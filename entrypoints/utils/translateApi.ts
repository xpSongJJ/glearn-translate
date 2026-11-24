import { waitForConfigEdits } from './config';
import { extensionRuntime } from './runtime';

const firstResponseTimeout = 45_000;
const streamIdleTimeout = 45_000;

/** 流式翻译各阶段耗时记录 */
export interface StreamTiming {
  entry: number;
  afterSync: number;
  readyRcvd: number;
  requestSent: number;
  firstReasoning: number;
  firstChunk: number;
}

interface StreamMessage {
  ready?: boolean;
  error?: string;
  source?: 'service';
  reasoning?: boolean;
  reset?: boolean;
  chunk?: string;
  done?: boolean;
  result?: string;
}

export async function translateTextStream(
  origin: string,
  context: string = document.title,
  onChunk: (chunk: string, reset?: boolean) => void,
  timing?: StreamTiming,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) throw new DOMException('翻译已取消', 'AbortError');
  await waitForConfigEdits();
  if (signal?.aborted) throw new DOMException('翻译已取消', 'AbortError');
  const runtime = extensionRuntime();
  if (timing) timing.afterSync = performance.now();

  return new Promise((resolve, reject) => {
    let port: ReturnType<typeof runtime.connect>;
    try {
      port = runtime.connect({ name: 'translate-stream' });
    } catch {
      reject(new Error('插件连接已失效，请刷新页面后重试'));
      return;
    }

    let fullText = '';
    let settled = false;
    let ready = false;
    let timeoutId: ReturnType<typeof setTimeout>;
    const finish = (error?: Error, result = origin, disconnect = true) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', abort);
      if (disconnect) {
        try { port.disconnect(); } catch { /* The extension context may have been unloaded. */ }
      }
      if (error) reject(error);
      else resolve(result);
    };
    const abort = () => finish(new DOMException('翻译已取消', 'AbortError'));
    const armTimeout = (idle = false) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(
        () => finish(new Error(idle ? '翻译请求超时：译文传输已中断' : '翻译请求超时：服务迟迟未响应')),
        idle ? streamIdleTimeout : firstResponseTimeout,
      );
    };

    port.onDisconnect.addListener(() => finish(new Error(
      runtime.id ? '翻译连接已断开，请重试' : '插件连接已失效，请刷新页面后重试',
    ), origin, false));

    port.onMessage.addListener((message: StreamMessage) => {
      if (settled) return;
      try {
        if (message.ready) {
          if (ready) return;
          ready = true;
          if (timing) timing.readyRcvd = performance.now();
          armTimeout();
          port.postMessage({ context, origin });
          if (timing) timing.requestSent = performance.now();
          return;
        }

        if (message.error) {
          finish(new Error(message.source === 'service' ? `翻译服务返回错误：${message.error}` : message.error));
          return;
        }

        if (message.reset) {
          armTimeout();
          fullText = '';
          onChunk('', true);
        }
        if (message.reasoning) {
          armTimeout(true);
          if (timing && timing.firstReasoning === 0) timing.firstReasoning = performance.now();
        }
        if (message.chunk) {
          armTimeout(true);
          if (timing && timing.firstChunk === 0) timing.firstChunk = performance.now();
          fullText += message.chunk;
          onChunk(message.chunk);
        }
        if (message.done) {
          const result = message.result || fullText || origin;
          if (!fullText && result !== origin) {
            if (timing && timing.firstChunk === 0) timing.firstChunk = performance.now();
            onChunk(result);
          }
          finish(undefined, result);
        }
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)));
      }
    });

    armTimeout();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
  });
}
