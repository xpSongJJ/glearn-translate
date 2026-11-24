import { reactive } from 'vue';
import { storage } from '@wxt-dev/storage';
import { Config } from './model';
import { extensionRuntime } from './runtime';
import { previousInlinePartOfSpeechUserPrompt } from './translationPrompt';
import { defaultOption, previousDefaultSystemPrompt, previousDefaultUserPrompt, previousPhoneticUserPrompt, previousCompactUserPrompt, previousPhoneticSystemPrompt, previousDictionarySystemPrompt, previousDictionaryUserPrompt, servicesType } from './option';

/** Merge supported settings only, so old backups cannot restore removed features. */
export function normalizeConfig(value: unknown): Config {
    const result = new Config();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
    const source = value as Record<string, unknown>;
    for (const key of Object.keys(result) as (keyof Config)[]) {
        const fallback = result[key];
        const candidate = source[key];
        if (fallback && typeof fallback === 'object') {
            if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
                const entries = Object.entries(candidate).filter(([service, item]) =>
                    servicesType.isAI(service) && (key === 'extra' || typeof item === 'string'));
                Object.assign(fallback, Object.fromEntries(entries));
            }
        } else if (typeof candidate === typeof fallback) {
            (result as any)[key] = candidate;
        }
    }
    if (!servicesType.isAI(result.service)) {
        result.service = Object.keys(result.token).find(service => result.token[service]?.trim()) || result.service;
        if (!servicesType.isAI(result.service)) result.service = new Config().service;
    }
    if (!['auto', 'light', 'dark'].includes(result.theme)) result.theme = 'auto';
    // The global switch is retired; old paused configurations must remain usable.
    result.on = true;
    if (result.to === 'default') result.to = '';
    const previousUserPrompt = 'Translate the following text into {{to}}, If translation is unnecessary (e.g. proper nouns, codes, etc.), return the original text. NO explanations. NO notes:\n\n{{origin}}';
    for (const service of Object.keys(result.user_role)) {
        if ([previousUserPrompt, previousDefaultUserPrompt, previousPhoneticUserPrompt, previousCompactUserPrompt, previousDictionaryUserPrompt, previousInlinePartOfSpeechUserPrompt].includes(result.user_role[service])) result.user_role[service] = defaultOption.user_role;
        if ([previousDefaultSystemPrompt, previousPhoneticSystemPrompt, previousDictionarySystemPrompt].includes(result.system_role[service])) result.system_role[service] = defaultOption.system_role;
    }
    result.count = Number.isFinite(result.count) ? Math.max(0, Math.floor(result.count)) : 0;
    return result;
}

export type ConfigPatch = Partial<Omit<Config, 'count' | 'on' | 'extra'>>;

const configKey = 'local:config';
const countKey = 'local:translationCount';

export const config = reactive(new Config());
const pendingEdits = new Set<ConfigPatch>();
let savedConfig = new Config();
let configReads = Promise.resolve();
let configWrites = Promise.resolve();
let editQueue = Promise.resolve();
let countWrites = Promise.resolve();

export function mergeConfigPatch(settings: Config, patch: ConfigPatch): Config {
    const updated: Record<string, unknown> = { ...settings };
    for (const name of Object.keys(patch)) {
        if (name === 'count' || name === 'on' || name === 'extra') continue;
        const key = name as keyof ConfigPatch;
        if (!Object.prototype.hasOwnProperty.call(settings, key)) continue;
        const value = patch[key];
        const before = settings[key];
        if (before && typeof before === 'object') {
            if (value && typeof value === 'object' && !Array.isArray(value)) updated[key] = { ...before, ...value };
        } else if (typeof value === typeof before) {
            updated[key] = value;
        }
    }
    return normalizeConfig(updated);
}

function showConfig() {
    const settings = Array.from(pendingEdits).reduce(mergeConfigPatch, savedConfig);
    Object.assign(config, settings);
}

function readConfig(stored: unknown): Config {
    if (typeof stored !== 'string') return normalizeConfig(stored);
    try {
        return normalizeConfig(JSON.parse(stored));
    } catch {
        return new Config();
    }
}

function refreshConfig() {
    const task = configReads.then(async () => {
        savedConfig = readConfig(await storage.getItem(configKey));
        showConfig();
    });
    configReads = task.catch(error => console.error('Failed to load translation settings:', error));
    return configReads;
}

storage.watch(configKey, () => { void refreshConfig(); });
export const configReady = refreshConfig();

function validCount(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

export function watchTranslationCount(update: (count: number | undefined) => void) {
    let watching = true;
    let receivedChange = false;
    const stop = storage.watch<number>(countKey, value => {
        receivedChange = true;
        update(validCount(value));
    });
    void storage.getItem<number>(countKey).then(value => {
        if (watching && !receivedChange) update(validCount(value));
    }).catch(error => console.error('Failed to load translation count:', error));
    return () => { watching = false; stop(); };
}

export function initializeConfig() {
    const task = configWrites.then(async () => {
        if (await storage.getItem(configKey) == null) {
            await storage.setItem(configKey, JSON.stringify(new Config()));
        }
    });
    configWrites = task.catch(() => {});
    return task;
}

/** Runs in the background, where all settings edits share a single write queue. */
export function writeConfigPatch(patch: ConfigPatch) {
    const task = configWrites.then(async () => {
        const latest = readConfig(await storage.getItem(configKey));
        const updated = mergeConfigPatch(latest, patch);
        if (JSON.stringify(updated) !== JSON.stringify(latest)) {
            await storage.setItem(configKey, JSON.stringify(updated));
        }
        await refreshConfig();
    });
    configWrites = task.catch(() => {});
    return task;
}

export async function translationSettings(): Promise<Config> {
    await configReady;
    await configWrites;
    return readConfig(await storage.getItem(configKey));
}

export function editConfig(patch: ConfigPatch) {
    pendingEdits.add(patch);
    showConfig();
    const task = editQueue.then(async () => {
        try {
            const response = await extensionRuntime().sendMessage({ type: 'update-config', patch });
            if (!response?.success) throw new Error('保存失败，请重试');
        } finally {
            await refreshConfig();
            pendingEdits.delete(patch);
            showConfig();
        }
    });
    editQueue = task.catch(() => {});
    return task;
}

export function waitForConfigEdits() {
    return editQueue;
}

/** The original count is the starting point for profiles created by earlier versions. */
export function recordTranslation(legacyCount: number) {
    const task = countWrites.then(async () => {
        const count = await storage.getItem<number>(countKey);
        await storage.setItem(countKey, (validCount(count) ?? legacyCount) + 1);
    });
    countWrites = task.catch(error => console.error('Failed to save translation count:', error));
    return countWrites;
}
