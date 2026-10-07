import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { mockApiPlugin } from './mock/index'
import { DEMO } from './mock/seed'

// Authoritative proxy table — the backend no longer ships a bundled web/
// console; nginx.conf mirrors this list for the Docker image. HttpOnly
// `session` cookie flows same-origin via `credentials:"include"`.
// In production, serve frontend and API same-origin or set CORS + Allow-Credentials.
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const bypassHtml = (
  req: IncomingMessage,
  _res: ServerResponse<IncomingMessage> | undefined,
  _opts: unknown,
): string | undefined => {
  const accept = req.headers.accept
  const isHtml = typeof accept === 'string' && accept.includes('text/html')
  if (isHtml) return '/index.html'
  return undefined
}

// en/index.html is the second HTML input (English public pages at /en/*). dev +
// preview only know the root SPA fallback (→ /index.html, the zh document), so
// document requests under /en are rewritten to /en/index.html here; nginx.conf
// mirrors this with its /en/ locations. Asset URLs carry extensions and stay put.
const rewriteEnEntry = (req: IncomingMessage): void => {
  const raw = req.url ?? ''
  const url = raw.split('?')[0]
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
      // Build identity — git sha (Docker ARG SOURCE_COMMIT) baked into the
      // bundle; shown in the console footer and attached to client-event
      // reports so first-user bugs are attributable to a deploy. 'dev' fallback.
      __BUILD_ID__: JSON.stringify(env.SOURCE_COMMIT || 'dev'),
    },
    server: {
      port: 5173,
      proxy: {
        '/auth': 'http://localhost:3000',
        '/orgs': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/billing': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/orders': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/balances': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/acquisition': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/audit': 'http://localhost:3000',
        // /notifications is a CONSOLE ROUTE now (the inbox page), on top of the
        // API prefix — so it needs the same bypass as /billing and friends: a
        // document navigation (Accept: text/html) must fall through to the SPA,
        // while the inbox's fetch calls still proxy. Without it a reload of
        // /notifications is proxied to the backend (nginx.conf already rewrites
        // text/html navigations for this prefix the same way).
        '/notifications': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/api-keys': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/webhooks': 'http://localhost:3000',
        '/health': 'http://localhost:3000',
        '/ready': 'http://localhost:3000',
        '/models': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/deployments': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/training': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/eval': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/datasets': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/gpu': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/sizing': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/dispatch': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/pool': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/queue': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/v1': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/observability': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/artifacts': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/hub-import': { target: 'http://localhost:3000', bypass: bypassHtml },
        // /catalog is a CONSOLE ROUTE too (the catalog page) — needs the same
        // bypassHtml treatment as /notifications so document navigations fall
        // through to the SPA while /catalog API fetches still proxy.
        '/catalog': { target: 'http://localhost:3000', bypass: bypassHtml },
        // /announcements is the public platform board (unauthenticated GET);
        // /admin hosts the operator API AND the SPA page /admin/announcements —
        // bypassHtml keeps document navigations on the SPA while fetches proxy.
        '/announcements': { target: 'http://localhost:3000', bypass: bypassHtml },
        '/admin': { target: 'http://localhost:3000', bypass: bypassHtml },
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
