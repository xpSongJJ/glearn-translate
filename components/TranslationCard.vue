<template>
  <section class="fr-translation-tooltip" :class="{ 'fr-dark-theme': dark }" aria-label="翻译结果" aria-live="polite">
    <div class="fr-tooltip-header" :class="{ 'fr-draggable': pinnable && pinned }" @mousedown="handleHeaderMouseDown">
      <span class="fr-service-meta">
        <span class="fr-service-label">{{ serviceLabel }}</span>
        <span v-if="loading && result" class="fr-streaming-dot" aria-hidden="true" />
      </span>
      <div class="fr-tooltip-actions">
        <button v-if="pinnable" class="fr-action-btn" :class="{ 'fr-pinned': pinned }" :aria-pressed="pinned"
          :aria-label="pinned ? '取消固定' : '固定卡片'" :title="pinned ? '取消固定' : '固定卡片'" @mousedown.prevent @click="$emit('toggle-pin')">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 3 5 5-4 1-4 4v4l-2 2-6-6 2-2h4l4-4zM8 16l-5 5" /></svg>
        </button>
        <button class="fr-action-btn" :disabled="!result || copying" @mousedown.prevent @click="copy"
          :class="{ 'fr-copy-success': copyStatus === '译文已复制' }"
          :aria-label="copyStatus === '译文已复制' ? copyStatus : '复制译文'" :title="copyStatus === '译文已复制' ? copyStatus : '复制译文'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline v-if="copyStatus === '译文已复制'" points="5 12 9 16 19 6" />
            <g v-else><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></g>
          </svg>
        </button>
        <button class="fr-close-btn" @click="$emit('close')" aria-label="关闭翻译" title="关闭">×</button>
      </div>
    </div>
    <div class="fr-tooltip-content">
      <div v-if="loading && !result" class="fr-loading-skeleton" role="status" aria-label="正在翻译">
        <span class="fr-skeleton-line" />
        <span class="fr-skeleton-line fr-skeleton-short" />
      </div>
      <div v-if="error" class="fr-error-message">{{ error }}
        <span v-if="errorAction.hint" class="fr-error-hint">{{ errorAction.hint }}</span>
        <button class="fr-retry-btn" @click="handleErrorAction">{{ errorAction.label }}</button>
      </div>
      <div v-if="result" class="fr-translation-result"><pre>{{ result }}</pre></div>
      <p v-if="copyStatus" class="fr-copy-status" :class="copyStatus === '译文已复制' ? 'fr-sr-only' : 'fr-copy-error'" role="status">{{ copyStatus }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { config } from '@/entrypoints/utils/config';
import { options } from '@/entrypoints/utils/option';
import { copyText } from '@/entrypoints/utils/clipboard';
import { translationErrorAction } from '@/entrypoints/utils/translationError';

const props = withDefaults(defineProps<{
  origin: string;
  result: string;
  loading: boolean;
  error: string;
  pinnable?: boolean;
  pinned?: boolean;
}>(), {});
const emit = defineEmits<{
  close: [];
  retry: [];
  'toggle-pin': [];
  'drag-start': [event: MouseEvent];
  configure: [field: string];
  refresh: [];
}>();
const errorAction = computed(() => translationErrorAction(props.error));
function handleErrorAction() {
  const action = errorAction.value.action;
  if (action === 'retry') emit('retry');
  else if (action === 'refresh') emit('refresh');
  else emit('configure', action);
}
function handleHeaderMouseDown(event: MouseEvent) {
  if (!props.pinnable || !props.pinned || event.button !== 0) return;
  if (event.target instanceof Element && event.target.closest('button')) return;
  event.preventDefault();
  emit('drag-start', event);
}
const media = window.matchMedia('(prefers-color-scheme: dark)');
const systemDark = ref(media.matches);
const updateSystemTheme = () => { systemDark.value = media.matches; };
media.addEventListener('change', updateSystemTheme);
const dark = computed(() => config.theme === 'dark' || (config.theme === 'auto' && systemDark.value));
const serviceLabel = computed(() => options.services.find(item => item.value === config.service)?.label || config.service);
const copying = ref(false);
const copyStatus = ref('');
let statusTimer: ReturnType<typeof setTimeout> | undefined;
watch(() => [props.origin, props.result], () => { copyStatus.value = ''; });
async function copy() {
  if (!props.result || copying.value) return;
  copying.value = true; copyStatus.value = '';
  clearTimeout(statusTimer);
  try {
    await copyText(props.result);
    copyStatus.value = '译文已复制';
    statusTimer = setTimeout(() => { copyStatus.value = ''; }, 1800);
  } catch (error) {
    copyStatus.value = error instanceof Error ? error.message : '复制失败，请选择译文手动复制';
  } finally { copying.value = false; }
}
onBeforeUnmount(() => { clearTimeout(statusTimer); media.removeEventListener('change', updateSystemTheme); });
</script>

<style scoped>
.fr-translation-tooltip {
  --card-bg: rgb(255 255 255 / 96%);
  --card-header: rgb(247 248 250 / 88%);
  --card-text: #1f2329;
  --card-muted: #6b7280;
  --card-border: rgb(15 23 42 / 9%);
  --card-accent: #3b71fe;
  --card-accent-soft: rgb(59 113 254 / 12%);
  --card-hover: rgb(15 23 42 / 6%);
  --card-skeleton: rgb(15 23 42 / 7%);
  --card-skeleton-hi: rgb(15 23 42 / 14%);
  --card-scroll: rgb(15 23 42 / 16%);
  color: var(--card-text);
  background: var(--card-bg);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(15 23 42 / 6%), 0 10px 28px -4px rgb(15 23 42 / 14%);
  overflow: hidden;
  text-align: left;
  box-sizing: border-box;
  font: 14px/1.65 Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}
.fr-translation-tooltip *,
.fr-translation-tooltip *::before,
.fr-translation-tooltip *::after {
  box-sizing: border-box;
}
.fr-dark-theme {
  --card-bg: rgb(28 30 36 / 95%);
  --card-header: rgb(36 39 47 / 92%);
  --card-text: #e6e9ef;
  --card-muted: #98a0b0;
  --card-border: rgb(255 255 255 / 10%);
  --card-accent: #6b9aff;
  --card-accent-soft: rgb(107 154 255 / 16%);
  --card-hover: rgb(255 255 255 / 8%);
  --card-skeleton: rgb(255 255 255 / 8%);
  --card-skeleton-hi: rgb(255 255 255 / 16%);
  --card-scroll: rgb(255 255 255 / 20%);
  box-shadow: 0 2px 4px rgb(0 0 0 / 28%), 0 12px 32px -4px rgb(0 0 0 / 48%);
}
.fr-tooltip-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px 6px 12px;
  background: var(--card-header);
  border-bottom: 1px solid var(--card-border);
}
.fr-tooltip-header.fr-draggable {
  cursor: grab;
}
.fr-tooltip-header.fr-draggable:active {
  cursor: grabbing;
}
.fr-service-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.fr-service-label {
  color: var(--card-muted);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.01em;
}
.fr-streaming-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--card-accent);
  animation: fr-pulse 1.1s ease-in-out infinite;
}
.fr-tooltip-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}
button {
  font: inherit;
}
.fr-action-btn,
.fr-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 4px;
  background: transparent;
  border: 0;
  border-radius: 6px;
  color: var(--card-muted);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
}
.fr-close-btn {
  font-size: 20px;
  line-height: 1;
}
.fr-action-btn:hover,
.fr-close-btn:hover {
  background: var(--card-hover);
  color: var(--card-text);
}
.fr-action-btn:active,
.fr-close-btn:active {
  transform: scale(0.93);
}
.fr-action-btn:disabled {
  opacity: 0.35;
  cursor: default;
  transform: none;
}
button:focus-visible {
  outline: 2px solid var(--card-accent);
  outline-offset: 1px;
}
.fr-tooltip-content {
  padding: 12px 14px;
  max-height: 320px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--card-scroll) transparent;
}
.fr-tooltip-content::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}
.fr-tooltip-content::-webkit-scrollbar-thumb {
  background: var(--card-scroll);
  border-radius: 999px;
}
.fr-tooltip-content::-webkit-scrollbar-track {
  background: transparent;
}
pre {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  user-select: text;
  cursor: text;
}
.fr-error-message,
.fr-copy-error {
  color: #ef4444;
  overflow-wrap: anywhere;
  font-size: 13px;
}
.fr-dark-theme .fr-error-message,
.fr-dark-theme .fr-copy-error {
  color: #f87171;
}
.fr-retry-btn {
  border: 0;
  background: transparent;
  color: var(--card-accent);
  cursor: pointer;
  padding: 0 4px;
  font-weight: 500;
}
.fr-retry-btn:hover {
  text-decoration: underline;
}
.fr-error-hint {
  display: block;
  color: var(--card-muted);
  font-size: 12px;
  margin-top: 4px;
}
.fr-action-btn.fr-pinned {
  color: var(--card-accent);
  background: var(--card-accent-soft);
}
.fr-copy-status {
  margin: 8px 0 0;
  font-size: 12px;
  color: #22c55e;
}
.fr-copy-status.fr-copy-error {
  color: #ef4444;
}
.fr-action-btn.fr-copy-success {
  color: #16a34a;
}
.fr-dark-theme .fr-action-btn.fr-copy-success {
  color: #4ade80;
}
.fr-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.fr-loading-skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 2px 0;
}
.fr-skeleton-line {
  display: block;
  height: 12px;
  width: 100%;
  border-radius: 6px;
  background: linear-gradient(90deg, var(--card-skeleton) 25%, var(--card-skeleton-hi) 50%, var(--card-skeleton) 75%);
  background-size: 200% 100%;
  animation: fr-shimmer 1.3s ease-in-out infinite;
}
.fr-skeleton-short {
  width: 64%;
}
@keyframes fr-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
@keyframes fr-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.85); }
  50% { opacity: 1; transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .fr-skeleton-line,
  .fr-streaming-dot {
    animation: none;
  }
  .fr-action-btn,
  .fr-close-btn {
    transition: none;
  }
}
</style>
