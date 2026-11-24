import { translationEndpoint } from '../utils/endpoint';
import {method} from "../utils/constant";
import {geminiMsgTemplate} from "../utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";


async function gemini(message: TranslationRequest, settings: Config, signal?: AbortSignal) {

    const endpoint = new URL(translationEndpoint(settings));
    if (!endpoint.searchParams.has('key')) endpoint.searchParams.set('key', settings.token[settings.service] || '');
    const resp = await fetch(endpoint.toString(), {
        signal,
        method: method.POST,
        headers: {'Content-Type': 'application/json'},
        body: geminiMsgTemplate(message.origin, settings),
    });
    if (resp.ok) {
        let result = await resp.json();
        return result.candidates[0].content.parts[0].text;
    } else {
        console.log(resp)
        throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

export default gemini;
