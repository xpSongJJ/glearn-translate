import { translationEndpoint } from '../utils/endpoint';
import {method} from "../utils/constant";
import {cozeTemplate} from "@/entrypoints/utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

async function coze(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    // 构建请求头
    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('Authorization', `Bearer ${settings.token[settings.service]}`);

    // 判断是否使用代理
    let url: string = translationEndpoint(settings);

    // 发起 fetch 请求
    const resp = await fetch(url, {
        signal,
        method: method.POST,
        headers: headers,
        body: cozeTemplate(message.origin, settings)
    });

    if (resp.ok) {
        let result = await resp.json();
        if (result.code === 0 && result.msg === "success") {
            console.log(result.messages[0])
            return result.messages[0].content;
        } else {
            throw new Error(`请求失败: ${result.msg}`);
        }
    } else {
        console.log(resp);
        throw new Error(`请求失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

export default coze;
