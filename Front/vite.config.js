import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { seoPlugin } from './seo-plugin.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), seoPlugin(loadEnv(mode, process.cwd(), 'VITE_'))],
  server: { proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true }, '/oauth2': { target: 'http://localhost:8080', changeOrigin: true }, '/login/oauth2': { target: 'http://localhost:8080', changeOrigin: true } } },
}))
