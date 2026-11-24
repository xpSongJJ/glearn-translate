import { configuredApiAddress, translationEndpoint } from './endpoint';
import type { Config } from './model';
import { services, servicesType } from './option';

const chatPath = /\/(?:chat\/completions|messages)\/?$/;
const geminiPath = /\/models\/[^/]+:generateContent\/?$/;

export function supportsModelListing(settings: Config): boolean {
    const { service } = settings;
    if (service === services.azureOpenai || servicesType.isTencent(service) || servicesType.isCoze(service)) return false;
    if (service !== services.minimax) return true;
    try {
        const { pathname } = new URL(configuredApiAddress(settings));
        return chatPath.test(pathname);
    } catch {
        return false;
    }
}

export function modelsApiAddress(settings: Config): URL {
    const { service } = settings;
    if (service === services.infini && !settings.proxy[service]) {
        return new URL('https://cloud.infini-ai.com/maas/v1/models');
    }
    const url = new URL(translationEndpoint(settings));
    url.pathname = service === services.gemini
        ? url.pathname.replace(geminiPath, '/models')
        : url.pathname.replace(chatPath, '/models');
    return url;
}

async function fetchYiyanModels({ ak, sk }: Config, signal?: AbortSignal): Promise<string[]> {
    const tokenUrl = new URL('https://aip.baidubce.com/oauth/2.0/token');
    tokenUrl.search = new URLSearchParams({ grant_type: 'client_credentials', client_id: ak, client_secret: sk }).toString();
    const tokenResponse = await fetch(tokenUrl, { method: 'POST', signal });
    if (!tokenResponse.ok) throw new Error(`获取百度 access_token 失败: ${tokenResponse.status}`);
    const { access_token } = await tokenResponse.json();
    if (typeof access_token !== 'string' || !access_token) throw new Error('百度 access_token 响应异常');

    const modelsUrl = new URL('https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/list');
    modelsUrl.searchParams.set('access_token', access_token);
    const modelResponse = await fetch(modelsUrl, { signal });
    if (!modelResponse.ok) throw new Error(`获取文心一言模型列表失败: ${modelResponse.status}`);
    const result = await modelResponse.json();
    const rows = result.result ?? result.data;
    if (!Array.isArray(rows)) throw new Error('模型列表返回格式异常');
    return rows.map(row => row?.modelName || row?.name || row?.id).filter(id => typeof id === 'string' && id);
}

export async function fetchModels(settings: Config, signal?: AbortSignal): Promise<string[] | null> {
    if (!supportsModelListing(settings)) return null;
    const { service } = settings;
    if (servicesType.isUseAkSk(service)) {
        return settings.ak && settings.sk ? fetchYiyanModels(settings, signal) : null;
    }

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
