import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Mirrors F:\InferenceAndTrain/web/vite.config.ts proxy table
// so HttpOnly `session` cookie flows same-origin via `credentials:"include"`.
// In production, serve frontend and API same-origin or set CORS + Allow-Credentials.
const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5173,
    proxy: {
      '/auth': 'http://localhost:3000',
      '/orgs': 'http://localhost:3000',
      '/billing': 'http://localhost:3000',
      '/audit': 'http://localhost:3000',
      '/notifications': 'http://localhost:3000',
      '/api-keys': 'http://localhost:3000',
      '/webhooks': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/ready': 'http://localhost:3000',
      '/models': 'http://localhost:3000',
      '/deployments': 'http://localhost:3000',
      '/training': 'http://localhost:3000',
      '/datasets': 'http://localhost:3000',
      '/gpu': 'http://localhost:3000',
      '/sizing': 'http://localhost:3000',
      '/dispatch': 'http://localhost:3000',
      '/pool': 'http://localhost:3000',
      '/queue': 'http://localhost:3000',
      '/quantization': 'http://localhost:3000',
      '/v1': 'http://localhost:3000',
      '/observability': 'http://localhost:3000',
      '/artifacts': 'http://localhost:3000',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
