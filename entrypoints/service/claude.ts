import { translationEndpoint } from '../utils/endpoint';
import {services} from "../utils/option";
import {method} from "../utils/constant";
import {claudeMsgTemplate} from "../utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

async function claude(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    // 构建请求头
    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('x-api-key', settings.token[services.claude]);
    headers.append('anthropic-version', '2023-06-01');
    headers.append('anthropic-dangerous-direct-browser-access', 'true');

    const url = translationEndpoint(settings);

    try {
        const resp = await fetch(url, {
            signal,
            method: method.POST,
            headers,
            body: claudeMsgTemplate(message.origin, settings)
        });

        if (!resp.ok) {
            throw new Error(`请求失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
        }

        const result = await resp.json();
        return result.content[0].text;
    } catch (error) {
        if (!signal?.aborted) console.error('Claude API 调用失败:', error);
        throw error;
    }
}

export default claude;
