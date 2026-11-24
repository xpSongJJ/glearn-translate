/** Remove entries written by versions that used the current page's storage. */
export function clearLegacyCache() {
    try {
        const storage = window.localStorage;
        for (let index = storage.length - 1; index >= 0; index--) {
            const key = storage.key(index);
            if (key?.startsWith('flcache_') && key.includes('_translation-ai_')) storage.removeItem(key);
        }
        storage.removeItem('flLastSessionTimestamp');
    } catch {
        // Some pages restrict access to Web Storage.
    }
}
