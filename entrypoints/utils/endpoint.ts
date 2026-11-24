import type { Config } from './model';
import { urls } from './constant';
import { services, customModelString, defaultOption } from './option';

export function selectedModel(settings: Config): string {
    const { service, model, customModel } = settings;
    return (model[service] === customModelString ? customModel[service] : model[service]) || '';
}

export function defaultApiAddress(settings: Config): string {
    const service = settings.service;
    if (service === services.custom) return defaultOption.custom;
    if (service === services.newapi) return defaultOption.newApiUrl;
    if (service === services.azureOpenai) return '';
    const model = selectedModel(settings);
    if (service === services.gemini) {
        return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || '{model}')}:generateContent`;
    }
    if (service === services.infini) {
        return model ? `https://cloud.infini-ai.com/maas/${encodeURIComponent(model)}/nvidia/chat/completions` : '';
    }
    if (service === services.minimax) {
        return model ? `https://api.minimax.chat/v1/text/${encodeURIComponent(model)}` : '';
    }
    return typeof urls[service] === 'string' ? urls[service] : '';
}

export function configuredApiAddress(settings: Config): string {
    if (settings.service === services.custom) return settings.custom;
    if (settings.service === services.newapi) return settings.newApiUrl;
    if (settings.service === services.azureOpenai) return settings.azureOpenaiEndpoint;
    return settings.proxy[settings.service] || defaultApiAddress(settings);
}

export function apiAddressPatch(settings: Config, value: string) {
    if (settings.service === services.custom) return { custom: value };
    if (settings.service === services.newapi) return { newApiUrl: value };
    if (settings.service === services.azureOpenai) return { azureOpenaiEndpoint: value };
    return { proxy: { [settings.service]: value === defaultApiAddress(settings) ? '' : value } };
}

export function newApiEndpoint(baseUrl: string): string {
    const url = new URL(baseUrl.trim());
    const path = url.pathname.replace(/\/+$/, '');
    url.pathname = path.endsWith('/chat/completions') ? path
        : path.endsWith('/v1') ? `${path}/chat/completions` : `${path}/v1/chat/completions`;
    return url.toString();
}

export function translationEndpoint(settings: Config): string {
    const address = configuredApiAddress(settings);
    return settings.service === services.newapi ? newApiEndpoint(address) : address.trim();
}
