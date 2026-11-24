import { translationEndpoint } from '../utils/endpoint';
// 引入所需模块
import {customModelString, services} from "../utils/option";
import {method} from "../utils/constant";
import {commonMsgTemplate} from "@/entrypoints/utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

async function infini(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    // 构建请求头
    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('Authorization', `Bearer ${settings.token[services.infini]}`);

    // 发起 fetch 请求
    const resp = await fetch(translationEndpoint(settings), {
        signal,
        method: method.POST,
        headers: headers,
        body: commonMsgTemplate(message.origin, settings)
    });

    if (resp.ok) {
        let result = await resp.json();
        return result.choices[0].message.content
    } else {
        console.error(resp);
        throw new Error(`请求失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

export default infini;
