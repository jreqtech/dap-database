import { createApp } from 'vue';
import App from './App.vue';
import { startCurrency } from './money';
import { route, startRouter } from './store';
import { startTheme } from './theme';
import './style.css';

startRouter();
startTheme();
startCurrency();
// A player's page arrives already drawn. Its code is loaded first, so the app takes over without a blank moment.
const ready = route.value.name === 'player' ? import('./components/PlayerPage.vue').catch(() => null) : Promise.resolve();
ready.then(() => createApp(App).mount('#app'));
