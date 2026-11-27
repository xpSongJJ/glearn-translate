<template>
  <div ref="selection-ref" class="fr-selection-translator-wrapper" :class="{ 'fr-dragging': isDragging }">
    <button v-if="showIndicator && !showTooltip && !cardLeaving" class="fr-selection-indicator" :class="{ 'fr-dark-indicator': dark }"
      aria-label="翻译选中文本" title="翻译选中文本" @mousedown.prevent @click="openTooltip"
      @mouseenter="scheduleOpen" @mouseleave="cancelOpen">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m5 8 6 6" />
        <path d="m4 14 6-6 2-3" />
        <path d="M2 5h12" />
        <path d="M7 2h1" />
        <path d="m22 22-5-10-5 10" />
        <path d="M14 18h6" />
      </svg>
    </button>
    <Transition name="fr-card" @after-leave="cardLeaving = false" @leave-cancelled="cardLeaving = false">
      <TranslationCard v-if="showTooltip" :origin="selectedText" :result="translationResult" :loading="isLoading"
        :error="error" @close="closeTooltip" @retry="getTranslation"
        pinnable :pinned="pinned" @toggle-pin="togglePin" @drag-start="startDrag"
        @configure="openSettings" @refresh="refreshPage"
        @mouseenter="clearHideTimer" @mouseleave="scheduleHide" />
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, watchEffect } from 'vue';
import { autoUpdate, computePosition, flip, hide, inline, offset, shift } from '@floating-ui/dom';
import TranslationCard from './TranslationCard.vue';
import { config } from '@/entrypoints/utils/config';
import { translateTextStream } from '@/entrypoints/utils/translateApi';
import { extensionRuntime } from '@/entrypoints/utils/runtime';

const container = useTemplateRef('selection-ref');
const selectedText = ref('');
const translationResult = ref('');
const error = ref('');
const isLoading = ref(false);
const showIndicator = ref(false);
const showTooltip = ref(false);
const cardLeaving = ref(false);
const pinned = ref(false);
const isDragging = ref(false);
const range = ref<Range | null>(null);
const media = window.matchMedia('(prefers-color-scheme: dark)');
const systemDark = ref(media.matches);
const updateSystemTheme = () => { systemDark.value = media.matches; };
media.addEventListener('change', updateSystemTheme);
const dark = computed(() => config.theme === 'dark' || (config.theme === 'auto' && systemDark.value));

let isSelecting = false;
let isSelectingInsideCard = false;
let selectionTimer: ReturnType<typeof setTimeout> | undefined;
let openTimer: ReturnType<typeof setTimeout> | undefined;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;
let requestId = 0;
let dragOffsetX = 0;
let dragOffsetY = 0;

watchEffect(onCleanup => {
  const reference = range.value;
  const element = container.value;
  if ((!showIndicator.value && !showTooltip.value) || !reference || !element) return;
  if (pinned.value) { element.style.visibility = 'visible'; return; }
  const update = () => {
    void computePosition(reference, element, {
      placement: 'right', strategy: 'fixed',
      middleware: [offset(6), flip({ fallbackPlacements: ['left', 'top-start', 'bottom-start'], padding: 12 }), shift({ padding: 8 }), hide(), inline()],
    }).then(({ x, y, placement, middlewareData }) => {
      if (pinned.value) return;
      Object.assign(element.style, { left: `${x}px`, top: `${y}px`, visibility: middlewareData.hide?.referenceHidden ? 'hidden' : 'visible' });
      element.setAttribute('data-placement', placement);
    });
  };
  onCleanup(autoUpdate(reference, element, update));
});

watch([selectedText, () => config.to, () => config.service], () => {
  controller?.abort(); requestId++;
  translationResult.value = ''; error.value = ''; isLoading.value = false;
  if (showTooltip.value) void getTranslation();
});

function clearOpenTimer() { clearTimeout(openTimer); }
function scheduleOpen() {
  clearHideTimer();
  clearOpenTimer();
  openTimer = setTimeout(() => { openTooltip(); }, 140);
}
function cancelOpen() {
  clearOpenTimer();
  scheduleHide();
}
function clearHideTimer() { clearTimeout(hideTimer); }
function scheduleHide() {
  clearHideTimer();
  if (pinned.value) return;
  hideTimer = setTimeout(() => {
    if (!showTooltip.value) return;
    cardLeaving.value = true;
    showTooltip.value = false;
  }, 350);
}
function openTooltip() {
  clearOpenTimer();
  clearHideTimer();
  cardLeaving.value = false;
  if (showTooltip.value) return;
  showTooltip.value = true;
  if (!translationResult.value && !isLoading.value) void getTranslation();
}
function closeTooltip() {
  if (isLoading.value) translationResult.value = '';
  clearOpenTimer(); clearHideTimer(); stopDrag();
  controller?.abort(); requestId++; isLoading.value = false;
  cardLeaving.value = false;
  pinned.value = false; showTooltip.value = false; showIndicator.value = false; range.value = null;
}
function togglePin() { pinned.value = !pinned.value; clearHideTimer(); }
function refreshPage() { window.location.reload(); }
function startDrag(event: MouseEvent) {
  const element = container.value;
  if (!pinned.value || !element) return;
  const rect = element.getBoundingClientRect();
  dragOffsetX = event.clientX - rect.left;
  dragOffsetY = event.clientY - rect.top;
  isDragging.value = true;
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', stopDrag);
}
function onDragMove(event: MouseEvent) {
  const element = container.value;
  if (!isDragging.value || !element) return;
  const rect = element.getBoundingClientRect();
  const maxX = Math.max(8, window.innerWidth - rect.width - 8);
  const maxY = Math.max(8, window.innerHeight - rect.height - 8);
  const x = Math.min(Math.max(8, event.clientX - dragOffsetX), maxX);
  const y = Math.min(Math.max(8, event.clientY - dragOffsetY), maxY);
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}
function stopDrag() {
  if (!isDragging.value) return;
  isDragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
}
async function openSettings(field: string) {
  try {
    const response = await extensionRuntime().sendMessage({ type: 'open-settings', field });
    if (!response?.success) throw new Error(response?.error || '无法打开配置，请点击插件图标进入“更多”');
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '无法打开配置，请点击插件图标进入“更多”'; }
}
async function getTranslation() {
  if (!selectedText.value) return;
  controller?.abort();
  const currentController = new AbortController(); controller = currentController;
  const currentId = ++requestId;
  isLoading.value = true; error.value = ''; translationResult.value = '';
  try {
    const result = await translateTextStream(selectedText.value, document.title, (chunk, reset) => {
      if (currentId === requestId) translationResult.value = reset ? '' : translationResult.value + chunk;
    }, undefined, currentController.signal);
    if (currentId === requestId) translationResult.value = result;
  } catch (cause) {
    if (currentId === requestId && !currentController.signal.aborted) error.value = cause instanceof Error ? cause.message : '翻译失败，请重试';
  } finally { if (currentId === requestId) isLoading.value = false; }
}
function insideCard(target: EventTarget | null, event?: Event) {
  const el = container.value;
  if (!el) return false;
  if (event && typeof event.composedPath === 'function' && event.composedPath().includes(el)) return true;
  if (!(target instanceof Node)) return false;
  if (el.contains(target)) return true;
  const root = el.getRootNode();
  return root instanceof ShadowRoot && (target === root.host || root.contains(target));
}
function hasShadowSelection() {
  const root = container.value?.getRootNode();
  if (!(root instanceof ShadowRoot)) return false;
  const shadowSelection = (root as ShadowRoot & { getSelection?: () => Selection | null }).getSelection?.();
  return !!(shadowSelection && shadowSelection.rangeCount > 0 && shadowSelection.toString().trim());
}
function handleSelection() {
  if (isSelecting || isSelectingInsideCard || pinned.value || hasShadowSelection()) return;
  clearTimeout(selectionTimer);
  selectionTimer = setTimeout(() => {
    if (isSelecting || isSelectingInsideCard || pinned.value || hasShadowSelection()) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    if (insideCard(selection.anchorNode) || insideCard(selection.focusNode)) return;
    const activeRange = selection.getRangeAt(0);
    if (insideCard(activeRange.commonAncestorContainer)) return;
    const text = selection.toString().trim();
    if (!text || text.length > 4096) return;
    selectedText.value = text;
    range.value = activeRange.cloneRange();
    showIndicator.value = true;
  }, 150);
}
function handleMouseDown(event: MouseEvent) {
  if (insideCard(event.target, event)) {
    isSelectingInsideCard = true;
    clearTimeout(selectionTimer);
    return;
  }
  isSelectingInsideCard = false;
  isSelecting = true;
}
function handleMouseUp(event: MouseEvent) {
  const wasInCard = isSelectingInsideCard || insideCard(event.target, event);
  isSelectingInsideCard = false;
  isSelecting = false;
  if (!wasInCard) handleSelection();
}
function handleClick(event: MouseEvent) { if (!pinned.value && !insideCard(event.target, event) && (showIndicator.value || showTooltip.value)) closeTooltip(); }
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !pinned.value && (showIndicator.value || showTooltip.value)) closeTooltip();
}
onMounted(() => {
  document.addEventListener('mousedown', handleMouseDown);
  document.addEventListener('mouseup', handleMouseUp);
  document.addEventListener('selectionchange', handleSelection);
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
});
onBeforeUnmount(() => {
  controller?.abort(); requestId++; clearOpenTimer(); clearHideTimer(); clearTimeout(selectionTimer); stopDrag();
  media.removeEventListener('change', updateSystemTheme);
  document.removeEventListener('mousedown', handleMouseDown);
  document.removeEventListener('mouseup', handleMouseUp);
  document.removeEventListener('selectionchange', handleSelection);
  document.removeEventListener('click', handleClick);
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.fr-selection-translator-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  width: max-content;
  max-width: min(360px, calc(100vw - 16px));
  z-index: 2147483647;
  box-sizing: border-box;
}
.fr-selection-translator-wrapper.fr-dragging {
  user-select: none;
}
.fr-selection-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid rgb(15 23 42 / 10%);
  border-radius: 8px;
  background: rgb(255 255 255 / 92%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #3b71fe;
  cursor: pointer;
  box-shadow: 0 2px 8px rgb(15 23 42 / 12%), 0 1px 2px rgb(15 23 42 / 6%);
  animation: fr-pop-in 0.16s cubic-bezier(0.2, 0.8, 0.2, 1);
  transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.16s ease, background-color 0.16s ease, border-color 0.16s ease;
  box-sizing: border-box;
}
.fr-selection-indicator:hover {
  transform: scale(1.08);
  background: #ffffff;
  border-color: rgb(59 113 254 / 35%);
  box-shadow: 0 4px 12px rgb(59 113 254 / 20%), 0 1px 3px rgb(15 23 42 / 8%);
}
.fr-selection-indicator:active {
  transform: scale(0.96);
}
.fr-selection-indicator.fr-dark-indicator {
  background: rgb(30 32 38 / 92%);
  border-color: rgb(255 255 255 / 12%);
  color: #6b9aff;
  box-shadow: 0 2px 10px rgb(0 0 0 / 35%), 0 1px 2px rgb(0 0 0 / 20%);
}
.fr-selection-indicator.fr-dark-indicator:hover {
  background: #252830;
  border-color: rgb(107 154 255 / 45%);
}
.fr-selection-indicator:focus-visible {
  outline: 2px solid #3b71fe;
  outline-offset: 2px;
}
.fr-translation-tooltip {
  width: min(350px, calc(100vw - 16px));
}
@keyframes fr-pop-in {
  from {
    opacity: 0;
    transform: scale(0.86);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
.fr-card-enter-active,
.fr-card-leave-active {
  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.fr-card-enter-from,
.fr-card-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .fr-selection-indicator {
    animation: none !important;
    transition: none !important;
  }
  .fr-card-enter-active,
  .fr-card-leave-active {
    transition: none !important;
  }
}
</style>
