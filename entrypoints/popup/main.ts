import { createApp } from 'vue';
import './style.css';
import App from './App.vue';
import { ElSelect, ElOption, ElInput, ElSwitch, ElButton } from 'element-plus';
import 'element-plus/es/components/select/style/css';
import 'element-plus/es/components/input/style/css';
import 'element-plus/es/components/switch/style/css';
import 'element-plus/es/components/button/style/css';
import 'element-plus/es/components/tooltip/style/css';
import 'element-plus/es/components/message/style/css';

// Apply last known theme synchronously before mount to prevent light-to-dark flash.
try {
  const cachedTheme = localStorage.getItem('glearn-theme') || 'auto';
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', cachedTheme === 'dark' || (cachedTheme === 'auto' && prefersDark));
} catch { /* ignore storage errors */ }

const app = createApp(App);
for (const component of [ElSelect, ElOption, ElInput, ElSwitch, ElButton]) {
  if (component.name) app.component(component.name, component);
}
app.mount('#app');
