import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage } from 'node:http'
import { mockApiPlugin } from './mock/index'
import { DEMO } from './mock/seed'

// Proxy invariant: every CP API lives under /api (backend basePath); /health
// and /ready are core probes at root. No console page path collides with an
// API prefix anymore, so no Accept-header disambiguation is needed. nginx.conf
// mirrors this for the Docker image. HttpOnly `session` cookie flows
// same-origin via `credentials:"include"`. In production, serve frontend and
// API same-origin or set CORS + Allow-Credentials.
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// en/index.html is the second HTML input (English public pages at /en/*). dev +
// preview only know the root SPA fallback (→ /index.html, the zh document), so
// document requests under /en are rewritten to /en/index.html here; nginx.conf
// mirrors this with its /en/ locations. Asset URLs carry extensions and stay put.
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
  // VITE_MOCK=true → in-process backend mock (mock/), zero real backend needed.
  const mockEnabled = ['true', '1', 'on', 'yes'].includes(String(env.VITE_MOCK ?? '').toLowerCase())

  return {
    plugins: [react(), mockApiPlugin({ enabled: mockEnabled }), enEntryFallback()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    // Mock 模式下把种子演示密钥注入 Playground（'' = 真后端时不注入），
    // 免得 dogfood 首跑拿着一个 mock 重启后必然失效的密钥撞 AUTH_MISSING。
    define: {
      __MOCK_DEMO_KEY__: JSON.stringify(mockEnabled ? DEMO.apiKey : ''),
      // The dev-only "you are talking to the mock" strip. Never true under a
      // test run: vitest loads .env too (and VITE_MOCK=true is the local
      // default), so a test that renders the console chrome does not inherit
      // a developer affordance.
      __MOCK_MODE__: JSON.stringify(mockEnabled && mode !== 'test'),
      // Build identity — git sha (Docker ARG SOURCE_COMMIT) baked into the
      // bundle; shown in the console footer and attached to client-event
      // reports so first-user bugs are attributable to a deploy. 'dev' fallback.
      __BUILD_ID__: JSON.stringify(env.SOURCE_COMMIT || 'dev'),
    },
    server: {
      port: 5173,
      proxy: {
        // Anchored like nginx's `location ~ ^/(api|health|ready)(?:/|$)`.
        // A bare '/api' key is a PREFIX match in Vite (url.startsWith), so
        // the console's own /api-keys page was proxied to the backend and a
        // hard navigation to it 404'd. Vite tests these keys against
        // path+query, so the boundary is '/' , '?' or end-of-string.
        // src/edge-contract.test.ts locks the shape and the no-collision rule.
        '^/api(?:[/?]|$)': 'http://localhost:3000',
        '^/health(?:[/?]|$)': 'http://localhost:3000',
        '^/ready(?:[/?]|$)': 'http://localhost:3000',
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: true, // maps stay in the image for debugging; nginx returns 404 for *.map publicly
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        // Two HTML inputs share the SPA bundle: index.html (zh, /) and
        // en/index.html (en, /en/) — the latter carries the English og/hreflang head.
        input: {
          main: path.resolve(__dirname, 'index.html'),
          en: path.resolve(__dirname, 'en/index.html'),
        },
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query', 'zustand'],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'mock/**/*.test.ts'],
    },
  }
})
