import { translationEndpoint } from '../utils/endpoint';
import {method} from "../utils/constant";
import {commonMsgTemplate} from "../utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";
import {contentPostHandler} from "@/entrypoints/utils/check";
import { services } from "../utils/option";

async function common(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    try {

        const headers = new Headers({
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${settings.token[settings.service]}`
        });

        if(settings.service === services.openrouter){
            headers.append('HTTP-Referer', 'https://fluent.thinkstu.com');
            headers.append('X-Title', 'Glearn');
        }
                
        const url = translationEndpoint(settings);

        const resp = await fetch(url, {
            signal,
            method: method.POST,
            headers,
            body: commonMsgTemplate(message.origin, settings)
        });

        if (!resp.ok) {
            throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
        }

        const result = await resp.json();
        return contentPostHandler(result.choices[0].message.content);
    } catch (error) {
        console.error('API调用失败:', error);
        throw error;
    }
}

export default common;
