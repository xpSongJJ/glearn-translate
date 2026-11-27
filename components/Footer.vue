<template>
  <div class="status-row">
    <span class="status-left">v{{ version }}</span>
    <span class="status-center">{{ computedCount }} 次翻译</span>
    <button class="status-right" :aria-expanded="showAdvanced" @click="showAdvanced = !showAdvanced">{{ showAdvanced ? '返回' : '更多' }}</button>
  </div>
</template>

<script lang="ts" setup>
import { inject, computed, onBeforeUnmount, ref } from 'vue';
import { config, watchTranslationCount } from '@/entrypoints/utils/config';
import type { Ref } from 'vue';
const version = process.env.VUE_APP_VERSION;
const showAdvanced = inject<Ref<boolean>>('showAdvanced')!;
const translationCount = ref<number>();
onBeforeUnmount(watchTranslationCount(count => { translationCount.value = count; }));
const computedCount = computed(() => translationCount.value ?? config.count);
</script>

<style scoped>
.status-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 8px 5px 14px;
  font-size: 11px;
  color: var(--fr-text-color-secondary);
  background: var(--fr-bg-color);
  border-top: 1px solid var(--fr-border-color-lighter);
}

.status-left {
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}

.status-center {
  flex: 1;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.status-right {
  border: 0;
  background: transparent;
  font-family: inherit;
  font-weight: 500;
  padding: 5px 10px;
  font-size: 11.5px;
  color: var(--fr-text-color-regular);
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
}

.status-right:hover {
  color: var(--fr-accent);
  background: var(--fr-fill-color-light);
}

.status-right:active {
  transform: scale(0.96);
}

.status-right:focus-visible {
  outline: 2px solid var(--fr-accent);
  outline-offset: 1px;
}
</style>
