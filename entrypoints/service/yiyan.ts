import {services, customModelString} from "../utils/option";
import {yiyanMsgTemplate} from "../utils/template";
import {method, urls} from "../utils/constant";
import type { Config } from "../utils/model";
import type { TranslationRequest } from "./_service";

// ERNIE-Bot 4.0 模型，模型定价页面：https://console.bce.baidu.com/qianfan/chargemanage/list
// api 文档中心：https://cloud.baidu.com/doc/WENXINWORKSHOP/s/clntwmv7t

// 文心一言根据 ak, sk 获取 secret 和 expiration
async function yiyan(message: TranslationRequest, settings: Config, signal?: AbortSignal) {

    let model = settings.model[services.yiyan] === customModelString ? settings.customModel[services.yiyan] : settings.model[services.yiyan]
    // model 参数转换
    if (model === "ERNIE-Bot 4.0") model = "completions_pro"
    else if (model === "ERNIE-Bot") model = "completions"
    else if (model === "ERNIE-Speed-8K") model = "ernie_speed"
    else if (model === "ERNIE-Speed-128K") model = "ernie-speed-128k"

    const secret = await getSecret(settings, signal);
    const url = `https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/${model}?access_token=${secret}`;

    // 发起 fetch 请求
    const resp = await fetch(url, {
        signal,
        method: method.POST,
        headers: {'Content-Type': 'application/json'},
        body: yiyanMsgTemplate(message.origin, settings)
    });

    if (resp.ok) {
        let result = await resp.json();
        if (result.error_code) throw new Error(`翻译失败: ${result.error_code} ${result.error_msg}`)
        return result.result
    } else {
        console.log(resp)
        throw new Error(`翻译失败: ${resp.status} ${resp.statusText} body: ${await resp.text()}`);
    }
}

let savedToken: { ak: string; sk: string; value: string; expiresAt: number } | undefined;

async function getSecret({ ak, sk }: Config, signal?: AbortSignal) {
    if (savedToken?.ak === ak && savedToken.sk === sk && savedToken.expiresAt > Date.now()) {
        return savedToken.value;
    }
    const params = new URLSearchParams({ grant_type: 'client_credentials', client_id: ak, client_secret: sk });
    const response = await fetch(urls[services.yiyan].tokenUrl, { method: method.POST, body: params, signal });
    const result = await response.json();
    if (!response.ok || typeof result.access_token !== 'string' || !result.access_token) {
        throw new Error(result.error_description || '文心一言获取 token 失败');
    }
    savedToken = { ak, sk, value: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 };
    return savedToken.value;
}

export default yiyan;
