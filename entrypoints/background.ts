import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { _service, type TranslationRequest } from './service/_service';
import { generateToken } from './service/zhipu';
import { copyInBackground } from './utils/backgroundClipboard';
import { clearTranslationCache, invalidatePendingCacheWrites, openTranslationCache } from './utils/cache';
import { getConfigurationError, contentPostHandler } from './utils/check';
import {
    initializeConfig, recordTranslation, translationSettings, writeConfigPatch, type ConfigPatch,
} from './utils/config';
import { resolveTargetLanguage } from './utils/common';
import { translationEndpoint } from './utils/endpoint';
import type { Config } from './utils/model';
import { defaultOption, services } from './utils/option';
import { openaiSSEStream } from './utils/sse';
import { commonMsgTemplate, deepseekMsgTemplate, minimaxTemplate, qwenMsgTemplate, zhipuMsgTemplate } from './utils/template';
import { translateWithQualityCheck } from './utils/translationQuality';

const streamingServices = new Set<string>([
    services.openai, services.azureOpenai, services.moonshot, services.baichuan,
    services.lingyi, services.jieyue, services.groq, services.huanYuan,
    services.doubao, services.siliconCloud, services.openrouter, services.grok,
    services.deepseek, services.custom, services.newapi, services.zhipu,
    services.qwen, services.infini, services.minimax,
]);

const templates: Record<string, typeof commonMsgTemplate> = {
    [services.deepseek]: deepseekMsgTemplate,
    [services.qwen]: qwenMsgTemplate,
    [services.minimax]: minimaxTemplate,
    [services.zhipu]: zhipuMsgTemplate,
};

type StreamUpdate = { chunk: string } | { reasoning: true } | { reset: true };

async function streamTranslation(
    origin: string, settings: Config, signal: AbortSignal, send: (update: StreamUpdate) => void,
) {
    const service = settings.service;
    const template = templates[service] || commonMsgTemplate;
    const body = { ...JSON.parse(template(origin, settings)), stream: true };
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (service === services.azureOpenai) {
        headers.set('api-key', settings.token[service]);
    } else {
        const token = service === services.zhipu ? generateToken(settings.token[service]) : settings.token[service];
        if (service === services.zhipu && !token) throw new Error('智谱 API Key 格式错误');
        if (token) headers.set('Authorization', `Bearer ${token}`);
    }
    if (service === services.openrouter) {
        headers.set('HTTP-Referer', 'https://fluent.thinkstu.com');
        headers.set('X-Title', 'Glearn');
    }

    const url = translationEndpoint(settings);
    const validate = (settings.user_role[service] || defaultOption.user_role) === defaultOption.user_role
        && (settings.system_role[service] || defaultOption.system_role) === defaultOption.system_role
        && !body.translation_options;
    return translateWithQualityCheck({
        origin,
        target: resolveTargetLanguage(origin, settings.to),
        enabled: validate,
        onRetry: () => send({ reset: true }),
        request: async (correction, previous) => {
            const payload = correction ? {
                ...body,
                messages: [...body.messages, { role: 'assistant', content: previous }, { role: 'user', content: correction }],
            } : body;
            const response = await fetch(url, {
                method: 'POST', headers, signal, body: JSON.stringify(payload),
            });
            if (!response.ok) {
                const data = await response.json().catch(() => null);
                const detail = typeof data?.error?.message === 'string' ? data.error.message : '';
                throw new Error(`翻译失败: ${response.status} ${response.statusText}${detail ? ` — ${detail}` : ''}`);
            }

            let fullText = '';
            if (response.headers.get('content-type')?.includes('text/event-stream')) {
                for await (const event of openaiSSEStream(response)) {
                    if (event.reasoning) send({ reasoning: true });
                    if (event.content) {
                        fullText += event.content;
                        send({ chunk: event.content });
                    }
                }
            } else {
                const data = await response.json();
                const content = data.choices?.[0]?.message?.content;
                if (typeof content === 'string') fullText = content;
            }
            const result = contentPostHandler(fullText);
            if (!result) throw new Error('翻译服务未返回译文');
            return result;
        },
    });
}

function isTranslationRequest(value: unknown): value is TranslationRequest {
    return typeof value === 'object' && value !== null && 'origin' in value && typeof value.origin === 'string';
}

export default defineBackground({
    persistent: { safari: false },
    main() {
        void initializeConfig().catch(error => console.error('Failed to initialize translation settings:', error));

        browser.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
            if (message?.type === 'open-settings') {
                const field = ['model', 'credentials', 'configuration'].includes(message.field) ? message.field : 'configuration';
                void browser.tabs.create({ url: browser.runtime.getURL(`/popup.html#settings-${field}`) }).then(
                    () => sendResponse({ success: true }),
                    () => sendResponse({ success: false, error: '无法打开配置，请点击插件图标进入“更多”' }),
                );
                return true;
            }
            if (message?.type === 'copy-translation' && typeof message.text === 'string') {
                void copyInBackground(message.text).then(
                    () => sendResponse({ success: true }),
                    error => sendResponse({ success: false, error: error instanceof Error ? error.message : '复制失败' }),
                );
                return true;
            }
            if (message?.type === 'update-config' && message.patch && typeof message.patch === 'object' && !Array.isArray(message.patch)) {
                const patch = message.patch as ConfigPatch;
                void writeConfigPatch(patch).then(
                    () => {
                        if (patch.useCache === false) invalidatePendingCacheWrites();
                        sendResponse({ success: true });
                    },
                    () => sendResponse({ success: false }),
                );
                return true;
            }
            if (message?.type === 'clear-translation-cache') {
                void clearTranslationCache().then(
                    () => sendResponse({ success: true }),
                    () => sendResponse({ success: false }),
                );
                return true;
            }
            if (!isTranslationRequest(message)) return;
            void (async () => {
                const settings = await translationSettings();
                const error = getConfigurationError(settings);
                if (error) throw new Error(error);
                void recordTranslation(settings.count);
                return _service[settings.service](message, settings);
            })().then(sendResponse, error => sendResponse({ error: error instanceof Error ? error.message : '翻译失败' }));
            return true;
        });

        browser.runtime.onConnect.addListener(port => {
            if (port.name !== 'translate-stream') return;
            const controller = new AbortController();
            const { signal } = controller;
            const abort = () => controller.abort();
            port.onDisconnect.addListener(abort);

            let started = false;
            port.onMessage.addListener(async (message: unknown) => {
                if (started || signal.aborted || !isTranslationRequest(message)) return;
                started = true;
                try {
                    const settings = await translationSettings();
                    signal.throwIfAborted();
                    const configurationError = getConfigurationError(settings);
                    if (configurationError) {
                        port.postMessage({ error: configurationError, done: true });
                        return;
                    }

                    const cached = await openTranslationCache(settings, message.origin);
                    signal.throwIfAborted();
                    if (cached?.result) {
                        port.postMessage({ result: cached.result, done: true });
                        return;
                    }

                    void recordTranslation(settings.count);
                    const result = streamingServices.has(settings.service)
                        ? await streamTranslation(message.origin, settings, signal, update => {
                            if (!signal.aborted) port.postMessage(update);
                        })
                        : await _service[settings.service](message, settings, signal);
                    signal.throwIfAborted();
                    if (typeof result !== 'string' || !result.trim()) throw new Error('翻译服务未返回译文');

                    cached?.store(result);
                    port.postMessage({ result, done: true });
                } catch (error) {
                    if (!signal.aborted) port.postMessage({
                        error: error instanceof Error ? error.message : String(error),
                        source: 'service',
                        done: true,
                    });
                } finally {
                    port.onDisconnect.removeListener(abort);
                }
            });
            port.postMessage({ ready: true });
        });
    },
});
