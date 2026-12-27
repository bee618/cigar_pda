import { defineConfig, loadEnv } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { forgeForApp } from './vite-forge'

/** 网页调试时转发到后端的路径 */
const API = ['/system/', '/cigar-store/', '/erp/', '/api/', '/upload/']

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    plugins: [forgeForApp(), uni()],
    server: {
      port: 5180,
      proxy: Object.fromEntries([...API.map((p) => [p, { target: env.VITE_PROXY, changeOrigin: true }]), ['/ws', { target: env.VITE_PROXY, ws: true, changeOrigin: true }]]),
    },
  }
})
