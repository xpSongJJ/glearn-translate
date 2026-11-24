import { translationEndpoint } from '../utils/endpoint';
import {services} from "../utils/option";
import {method} from "../utils/constant";
import {minimaxTemplate} from "../utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

async function minimax(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    // 构建请求头
    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('Authorization', `Bearer ${settings.token[services.minimax]}`);

    let url = translationEndpoint(settings);

    console.log(url)

    // 发起 fetch 请求
    const resp = await fetch(url, {
        signal,
        method: method.POST,
        headers: headers,
        body: minimaxTemplate(message.origin, settings)
    })
    if (resp.ok) {
        let result = await resp.json();
        console.log(JSON.stringify(result))
        return result.choices[0].message.content
    } else {
        console.log(resp)
        throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}


export default minimax;
