import { createApp } from 'vue';
import App from './App.vue';
import { startCurrency } from './money';
import { startTheme } from './theme';
import './styles.css';
import './audit.css';

startTheme();
startCurrency();
createApp(App).mount('#app');
