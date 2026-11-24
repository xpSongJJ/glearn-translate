import { translationEndpoint } from '../utils/endpoint';
import {commonMsgTemplate} from "../utils/template";
import {method} from "../utils/constant";
import {services} from "@/entrypoints/utils/option";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";
import {contentPostHandler} from "@/entrypoints/utils/check";

async function custom(message: TranslationRequest, settings: Config, signal?: AbortSignal) {

    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('Authorization', `Bearer ${settings.token[services.custom]}`);

    const resp = await fetch(translationEndpoint(settings), {
        signal,
        method: method.POST,
        headers: headers,
        body: commonMsgTemplate(message.origin, settings)
    });

    if (resp.ok) {
        let result = await resp.json();
        return  contentPostHandler(result.choices[0].message.content);
    } else {
        console.log("翻译失败：", resp);
        throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

export default custom;
