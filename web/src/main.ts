import { createApp } from 'vue'
import ui from '@nuxt/ui/vue-plugin'
import App from './App.vue'
import { i18n } from './lib/i18n.ts'
import './style.css'

createApp(App).use(i18n).use(ui).mount('#app')
