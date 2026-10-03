// Vite plugin: full in-process backend mock. Enable with VITE_MOCK=true in .env
// (or the environment) — `pnpm dev` and `pnpm preview` then run with zero backend:
// auth cookie sessions, org isolation, upload flow, deployment/training state
// machines, billing, observability, and /v1/* SSE inference all work offline.

import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { createMockMiddleware, allRoutes, type MockMiddleware } from './server.js'
import { seedDb, DEMO } from './seed.js'

export type MockApiOptions = { enabled?: boolean }

type MountableServer = Pick<ViteDevServer, 'middlewares' | 'config' | 'httpServer'> & Partial<Pick<PreviewServer, 'httpServer'>>

export function mockApiPlugin(options: MockApiOptions = {}): Plugin {
  const mount = (server: MountableServer, via: 'dev' | 'preview') => {
    if (options.enabled === false) return
    const db = seedDb()
    const middleware = createMockMiddleware(db)
    server.middlewares.use(middleware)

    const routes = allRoutes().length
    const log = (line: string) => server.config.logger.info(line)
    const banner = () => {
      log('')
      log(`  \x1b[36m[mock-api]\x1b[0m \x1b[1mbackend mock ACTIVE\x1b[0m (${via}) — \x1b[2mno real backend needed\x1b[0m`)
      log(`  \x1b[36m[mock-api]\x1b[0m ${routes} routes · in-memory state resets on server restart`)
      log(`  \x1b[36m[mock-api]\x1b[0m login \x1b[2m${DEMO.phone} + SMS OTP (devCode shown in the form)\x1b[0m — same account as \x1b[2m${DEMO.email} / ${DEMO.password}\x1b[0m`)
      log(`  \x1b[36m[mock-api]\x1b[0m org \x1b[2m${DEMO.orgName}\x1b[0m · key \x1b[2m${DEMO.apiKey}\x1b[0m`)
      log(`  \x1b[36m[mock-api]\x1b[0m cold-start demo: inference on deployment \x1b[2mllama-cold\x1b[0m → 503 + auto-retry`)
      log(`  \x1b[36m[mock-api]\x1b[0m rate-limit demo: prompt containing \x1b[2m/429\x1b[0m or \x1b[2m/quota\x1b[0m`)
      log('')
    }
    if (server.httpServer) {
      server.httpServer.once('listening', banner)
      server.httpServer.once('close', () => middleware.stop())
    } else {
      banner()
    }
  }

  return {
    name: 'inference-mock-api',
    configureServer(server: ViteDevServer) {
      mount(server, 'dev')
    },
    configurePreviewServer(server: PreviewServer) {
      mount(server, 'preview')
    },
  }
}
