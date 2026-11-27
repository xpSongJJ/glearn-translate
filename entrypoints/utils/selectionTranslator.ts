import { createApp, type App } from 'vue';
import { createShadowRootUi, type ShadowRootContentScriptUi } from 'wxt/utils/content-script-ui/shadow-root';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import SelectionTranslator from '@/components/SelectionTranslator.vue';

let ui: ShadowRootContentScriptUi<App> | null = null;

/**
 * 挂载选词翻译组件（Shadow DOM 隔离宿主样式）
 */
export async function mountSelectionTranslator(ctx: ContentScriptContext) {
  if (ui) return ui;

  ui = await createShadowRootUi(ctx, {
    name: 'glearn-selection-translator',
    position: 'inline',
    anchor: 'body',
    onMount(container, _shadow, shadowHost) {
      shadowHost.id = 'glearn-selection-translator-container';
      shadowHost.style.all = 'initial';
      const app = createApp(SelectionTranslator);
      app.mount(container);
      return app;
    },
    onRemove(app) {
      app?.unmount();
    },
  });

  ui.mount();
  return ui;
}

/**
 * 卸载选词翻译组件
 */
export function unmountSelectionTranslator() {
  if (ui) {
    ui.remove();
    ui = null;
  }
}
