import { editConfig } from './config';
import { customModelString, services } from './option';

let containerEl: HTMLElement | null = null;

export function mountNewApiComponent() {
  if (containerEl) return;

  const container = document.createElement('div');
  container.id = 'fluent-new-api-container';
  document.body.appendChild(container);
  containerEl = container;

  container.addEventListener('fluent:prefill', async event => {
    const payload = (event as CustomEvent).detail;
    if (payload?.id !== 'new-api' || typeof payload.baseUrl !== 'string') return;
    const { baseUrl } = payload;
    const apiKey = typeof payload.apiKey === 'string' ? payload.apiKey : '';
    const model = typeof payload.model === 'string' ? payload.model.trim() : '';
    const maskedKey = apiKey ? apiKey.slice(0, 3) + '***' + apiKey.slice(-3) : '(空)';
    const confirmed = window.confirm(
      `检测到 New API 配置：\n- 接口地址: ${baseUrl || '(空)'}\n- API Key: ${maskedKey}\n- 模型: ${model || '(空)'}\n\n是否应用该配置并切换到 New API？`
    );
    if (!confirmed) return;

    try {
      await editConfig({
        service: services.newapi,
        newApiUrl: baseUrl,
        token: { [services.newapi]: apiKey },
        ...(model && {
          model: { [services.newapi]: customModelString },
          customModel: { [services.newapi]: model },
        }),
      });
    } catch (error) {
      console.error('Error saving New API settings:', error);
    }
  });
}

export function unmountNewApiComponent() {
  containerEl?.remove();
  containerEl = null;
}
