import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage } from 'node:http'
import { mockApiPlugin } from './mock/index'
import { DEMO } from './mock/seed'







const __dirname = path.dirname(fileURLToPath(import.meta.url))





const rewriteEnEntry = (req: IncomingMessage): void => {
  const raw = req.url ?? ''
  const url = raw.split('?')[0]!
  if (url === '/en' || (url.startsWith('/en/') && !path.extname(url))) {
    req.url = `/en/index.html${raw.slice(url.length)}`
  }
}
const enEntryFallback = () => ({
  name: 'en-entry-fallback',
  configureServer(server: ViteDevServer) {
    server.middlewares.use((req, _res, next) => {
      rewriteEnEntry(req)
      next()
    })
  },
  configurePreviewServer(server: PreviewServer) {
    server.middlewares.use((req, _res, next) => {
      rewriteEnEntry(req)
      next()
    })
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')

  const mockEnabled = ['true', '1', 'on', 'yes'].includes(String(env.VITE_MOCK ?? '').toLowerCase())

  return {
    plugins: [react(), mockApiPlugin({ enabled: mockEnabled }), enEntryFallback()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },


    define: {
      __MOCK_DEMO_KEY__: JSON.stringify(mockEnabled ? DEMO.apiKey : ''),




      __MOCK_MODE__: JSON.stringify(mockEnabled && mode !== 'test'),



      __BUILD_ID__: JSON.stringify(env.SOURCE_COMMIT || 'dev'),
    },
    server: {
      port: 5173,
      proxy: {






        '^/api(?:[/?]|$)': 'http://localhost:3000',
        '^/health(?:[/?]|$)': 'http://localhost:3000',
        '^/ready(?:[/?]|$)': 'http://localhost:3000',
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 500,
      rollupOptions: {


        input: {
          main: path.resolve(__dirname, 'index.html'),
          en: path.resolve(__dirname, 'en/index.html'),
        },
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query', 'zustand'],
            motion: ['motion/react'],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      disableConsoleIntercept: true,
      silent: 'passed-only',
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'mock/**/*.test.ts'],
    },
  }
})
