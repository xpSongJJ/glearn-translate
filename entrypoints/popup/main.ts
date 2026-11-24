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

const app = createApp(App);
for (const component of [ElSelect, ElOption, ElInput, ElSwitch, ElButton]) {
  if (component.name) app.component(component.name, component);
}
app.mount('#app');
