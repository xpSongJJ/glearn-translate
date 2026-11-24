import { translationEndpoint } from '../utils/endpoint';
import {services} from "../utils/option";
import {method} from "../utils/constant";
import {qwenMsgTemplate} from "../utils/template";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

// 文档：https://help.aliyun.com/zh/dashscope/developer-reference/qwen-api-details
async function qwen(message: TranslationRequest, settings: Config, signal?: AbortSignal) {
    // 构建请求头
    let headers = new Headers();
    headers.append('Content-Type', 'application/json');
    headers.append('Authorization', `Bearer ${settings.token[services.qwen]}`);

    // 判断是否使用代理
    let url: string = translationEndpoint(settings);

    const resp = await fetch(url, {
        signal,
        method: method.POST,
        headers: headers,
        body: qwenMsgTemplate(message.origin, settings)
    });

    if (resp.ok) {
        let result = await resp.json();
        return result.choices[0].message.content;
    } else {
        console.log(resp)
        throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

export default qwen;


//
