import { translationEndpoint } from './endpoint';
import type { Config } from './model';
import { services, servicesType } from './option';

const chatPath = /\/(?:chat\/completions|messages)\/?$/;
const geminiPath = /\/models\/[^/]+:generateContent\/?$/;

export function supportsModelListing(settings: Config): boolean {
    const { service } = settings;
    return service !== services.azureOpenai && !servicesType.isTencent(service);
}

export function modelsApiAddress(settings: Config): URL {
    const { service } = settings;
    const url = new URL(translationEndpoint(settings));
    url.pathname = service === services.gemini
        ? url.pathname.replace(geminiPath, '/models')
        : url.pathname.replace(chatPath, '/models');
    return url;
}

export async function fetchModels(settings: Config, signal?: AbortSignal): Promise<string[] | null> {
    if (!supportsModelListing(settings)) return null;
    const { service } = settings;

    const url = modelsApiAddress(settings);
    const token = settings.token[service];
    const headers = new Headers();
    if (service === services.claude) {
        headers.set('x-api-key', token ?? '');
        headers.set('anthropic-version', '2023-06-01');
    } else if (service === services.gemini) {
        if (!url.searchParams.has('key')) url.searchParams.set('key', token ?? '');
    } else if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(url, { headers, signal });
    if (!response.ok) throw new Error(`获取模型列表失败: ${response.status} ${response.statusText}`);
    const result = await response.json();
    const rows = service === services.gemini ? result.models : result.data;
    if (!Array.isArray(rows)) throw new Error('模型列表返回格式异常');
    return rows.map(row => {
        if (service === services.gemini) return typeof row?.name === 'string' ? row.name.replace(/^models\//, '') : '';
        return row?.id;
    }).filter(id => typeof id === 'string' && id);
}
