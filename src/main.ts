import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@virgilvox/hackbuild-ui/fonts.css'
import '@virgilvox/hackbuild-ui/styles.css'
import '@/styles/app.css'
import '@/styles/holo.css'
import App from './App.vue'
import { router } from './router'

createApp(App).use(createPinia()).use(router).mount('#app')
