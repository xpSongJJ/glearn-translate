import { defineContentScript } from 'wxt/utils/define-content-script';
import { configReady } from './utils/config';
import { clearLegacyCache } from './utils/legacyCache';
import { mountSelectionTranslator, unmountSelectionTranslator } from './utils/selectionTranslator';
import { mountNewApiComponent, unmountNewApiComponent } from './utils/newApi';

export default defineContentScript({
    matches: ['<all_urls>'],
    runAt: 'document_end',
    cssInjectionMode: 'ui',
    async main(ctx) {
        await configReady;
        clearLegacyCache();
        await mountSelectionTranslator(ctx);
        mountNewApiComponent();
        ctx.onInvalidated(() => {
            unmountSelectionTranslator();
            unmountNewApiComponent();
        });
    },
});
