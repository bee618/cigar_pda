import { createSSRApp } from 'vue'
import App from './App.vue'
import { thumb } from './utils/thumb'

export function createApp() {
  const app = createSSRApp(App)
  app.config.globalProperties.thumb = thumb
  return { app }
}
