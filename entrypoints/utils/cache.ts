import { storage } from '@wxt-dev/storage';
import type { Config } from './model';
import { selectedModel, translationEndpoint } from './endpoint';
import { translationPromptVersion } from './translationPrompt';

interface CacheEntry {
    key: string;
    expiresAt: number;
    result: string;
}

const cacheKey = 'local:translationCache';
const maxEntries = 128;
const maxBytes = 1024 * 1024;
const ttl = 24 * 60 * 60 * 1000;
const encoder = new TextEncoder();
let generation = 0;
let queue = Promise.resolve();

function enqueue<T>(run: () => Promise<T>) {
    const result = queue.then(run);
    queue = result.then(() => {}, () => {});
    return result;
}

async function readEntries() {
    const entries = await storage.getItem<CacheEntry[]>(cacheKey);
    return (Array.isArray(entries) ? entries : []).filter(entry => entry?.expiresAt > Date.now());
}

async function hashKey(settings: Config, origin: string) {
    const { service } = settings;
    const input = JSON.stringify([
        translationPromptVersion, service, translationEndpoint(settings), selectedModel(settings),
        settings.from, settings.to, settings.system_role[service], settings.user_role[service],
        settings.robot_id[service], settings.token[service], settings.ak, settings.sk,
        settings.tencentSecretId, settings.tencentSecretKey, origin,
    ]);
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function openTranslationCache(settings: Config, origin: string) {
    if (!settings.useCache) return;
    const requestGeneration = generation;
    try {
        const key = await hashKey(settings, origin);
        const result = await enqueue(async () => {
            const entries = await readEntries();
            if (requestGeneration === generation) return entries.find(entry => entry.key === key)?.result;
        });
        return {
            result,
            store(translation: string) {
                if (!translation || translation === origin || requestGeneration !== generation) return;
                void enqueue(async () => {
                    if (requestGeneration !== generation) return;
                    const entry = { key, expiresAt: Date.now() + ttl, result: translation };
                    let bytes = encoder.encode(JSON.stringify(entry)).byteLength + 2;
                    if (bytes > maxBytes) return;
                    const entries = [entry];
                    for (const previous of await readEntries()) {
                        if (previous.key === key) continue;
                        bytes += encoder.encode(JSON.stringify(previous)).byteLength + 1;
                        if (entries.length >= maxEntries || bytes > maxBytes) break;
                        entries.push(previous);
                    }
                    await storage.setItem(cacheKey, entries);
                }).catch(() => {});
            },
        };
    } catch {
        // Translation remains available if extension storage is unavailable.
    }
}

export function invalidatePendingCacheWrites() {
    generation++;
}

export function clearTranslationCache() {
    invalidatePendingCacheWrites();
    return enqueue(() => storage.removeItem(cacheKey));
}
