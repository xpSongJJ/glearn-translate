import {services} from "../utils/option";
import custom from "./custom";
import qwen from "./qwen";
import zhipu from "./zhipu";
import gemini from "./gemini";
import claude from "./claude";
import common from "@/entrypoints/service/common";
import deepseek from "./deepseek";
import newapi from "./newapi";
import azureOpenai from "./azure-openai";
import hunyuanTranslation from "./hunyuan-translation";

import type { Config } from "../utils/model";

export interface TranslationRequest {
    origin: string;
}

type ServiceFunction = (message: TranslationRequest, settings: Config, signal?: AbortSignal) => Promise<string>;
type ServiceMap = {[key: string]: ServiceFunction;};

export const _service: ServiceMap = {

    // 大模型翻译
    [services.custom]: custom,
    [services.qwen]: qwen,
    [services.zhipu]: zhipu,
    [services.gemini]: gemini,
    [services.claude]: claude,
    [services.deepseek]: deepseek,
    [services.newapi]: newapi,
    // openai schema
    [services.openai]: common,
    [services.azureOpenai]: azureOpenai,
    [services.moonshot]: common,
    [services.baichuan]: common,
    [services.yiyan]: common,
    [services.minimax]: common,
    [services.infini]: common,
    [services.jieyue]: common,
    [services.groq]: common,
    [services.huanYuan]: common,
    [services.huanYuanTranslation]: hunyuanTranslation,
    [services.doubao]: common,
    [services.siliconCloud]: common,
    [services.openrouter]: common,
    [services.grok]: common,
}
