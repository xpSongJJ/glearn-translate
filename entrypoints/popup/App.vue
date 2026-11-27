<template>
  <div class="popup-shell">
    <main class="popup-content"><Main/></main>
    <footer class="footer-bar"><Footer/></footer>
  </div>
</template>

<script lang="ts" setup>
import { ref, provide } from 'vue'
import Main from "../../components/Main.vue";
import Footer from "../../components/Footer.vue";
// Element Plus 基础与暗色变量（先引入，确保自定义主题变量生效）
import 'element-plus/theme-chalk/base.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import '../../styles/theme.css';

const showAdvanced = ref(window.location.hash.startsWith('#settings-'));
provide('showAdvanced', showAdvanced);

</script>

<style scoped>
.popup-shell {
  display: flex;
  flex-direction: column;
  max-height: 600px;
  background: var(--fr-bg-color);
}
.popup-content {
  padding: 12px 14px;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--fr-scrollbar-thumb) transparent;
}
.popup-content::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}
.popup-content::-webkit-scrollbar-thumb {
  background: var(--fr-scrollbar-thumb);
  border-radius: 999px;
}
.popup-content::-webkit-scrollbar-thumb:hover {
  background: var(--fr-scrollbar-thumb-hover);
}
.popup-content::-webkit-scrollbar-track {
  background: transparent;
}

.footer-bar {
  flex-shrink: 0;
  min-height: 0;
}
</style>
