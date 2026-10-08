// Edge contract guard for the console's own proxy/cache layer — the
// frontend-side mirror of the backend repo's test/caddy-proxy-table.test.ts.
// Two prod incidents motivate it: (a) edge proxy tables drifted from the API
// route prefixes the app fetches, so a /balances call hit the SPA fallback
// and got 200 text/html; (b) index.html went out with no Cache-Control, so
// browsers heuristic-cached the shell and served it to same-URL API fetches
// (Vary doesn't cover Accept), or pinned a stale shell across redeploys.
//
// nginx.conf is the prod edge for the console container; vite.config.ts holds
// the authoritative dev proxy table — they must not drift from each other.
// Since the API namespace migration the whole CP API lives under /api
// (backend basePath); /health /ready are root probes. No page path collides
// with an API prefix anymore, so no Accept-header disambiguation survives.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const NGINX = readFileSync(join(import.meta.dirname, '../nginx.conf'), 'utf8')
const VITE = readFileSync(join(import.meta.dirname, '../vite.config.ts'), 'utf8')

/** Prefixes the console actually calls — the incident-driven floor. After the
 *  namespace migration that floor is exactly the /api namespace plus the two
 *  root probes; the module routes (/models, /v1/*, …) all live under it. */
const REQUIRED_PREFIXES = ['api', 'health', 'ready']

/** The alternation out of `location ~ ^/(a|b|c)(?:/|$)`. */
function nginxApiPrefixes(): Set<string> {
  const m = NGINX.match(/location\s*~\s*\^\/\(([^)]+)\)\(\?:\/\|\$\)/)
  if (!m) throw new Error('nginx.conf: no API location regex alternation found')
  return new Set(m[1]!.split('|'))
}

/** Proxy keys from vite.config.ts `server.proxy` — lines like `'/auth':`. */
function viteProxyPrefixes(): Set<string> {
  const keys = new Set<string>()
  for (const m of VITE.matchAll(/^\s*'(\/[a-z0-9-]+)':/gm)) {
    keys.add(m[1]!.slice(1))
  }
  if (keys.size === 0) throw new Error('vite.config.ts: no proxy prefixes parsed')
  return keys
}

/** Brace-matched `location … { … }` blocks (name = the match expression). */
function locationBlocks(text: string): { match: string; body: string }[] {
  const blocks: { match: string; body: string }[] = []
  for (const m of text.matchAll(/\blocation\s*(=|~)?\s*(\S+)\s*\{/g)) {
    const start = m.index + m[0].length
    let depth = 1
    let i = start
    while (i < text.length && depth > 0) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') depth--
      i++
    }
    blocks.push({ match: `${m[1] ?? ''} ${m[2]}`.trim(), body: text.slice(start, i - 1) })
  }
  return blocks
}

describe('nginx API proxy table', () => {
  const proxied = nginxApiPrefixes()

  it('covers every prefix in the vite dev-proxy table (dev/prod drift)', () => {
    const missing = [...viteProxyPrefixes()].filter((p) => !proxied.has(p))
    expect(missing, `nginx.conf API location is missing vite prefixes: ${missing.join(', ')}`).toEqual([])
  })

  it('covers the required console-API prefix floor', () => {
    const missing = REQUIRED_PREFIXES.filter((p) => !proxied.has(p))
    expect(
      missing,
      `nginx.conf API location is missing: ${missing.join(', ')} — fetches would hit the SPA fallback and return HTML`,
    ).toEqual([])
  })

  it('proxies exactly the /api namespace + root probes — page paths stay on the SPA', () => {
    // A stray re-added prefix (e.g. 'models') would swallow the console page
    // of the same name; a dropped one would leak API calls into the fallback.
    expect([...proxied].sort()).toEqual(['api', 'health', 'ready'])
    const api = locationBlocks(NGINX).find((b) => b.match.startsWith('~ ^/('))
    expect(api).toBeDefined()
    // No Accept: text/html → index.html disambiguation survives: no page path
    // collides with an API prefix anymore.
    expect(api!.body).not.toContain('text/html')
    expect(api!.body).not.toContain('index.html')
  })
})

describe('nginx cache contract', () => {
  const blocks = locationBlocks(NGINX)

  it('index.html (exact match) sends Cache-Control: no-cache', () => {
    const index = blocks.find((b) => b.match === '= /index.html')
    expect(index?.body).toContain('add_header Cache-Control "no-cache"')
  })

  it('the SPA fallback (location /) sends Cache-Control: no-cache', () => {
    const fallback = blocks.find((b) => b.match === '/')
    expect(fallback).toBeDefined()
    expect(fallback!.body).toContain('try_files $uri $uri/ /index.html')
    expect(fallback!.body).toContain('add_header Cache-Control "no-cache"')
  })

  it('/assets/ is immutable and fails closed on a missing file', () => {
    const assets = blocks.find((b) => b.match === '/assets/')
    expect(assets?.body).toContain('add_header Cache-Control "public, max-age=31536000, immutable"')
    expect(assets?.body).toContain('try_files $uri =404')
  })

  it('immutable appears only in /assets/ — unhashed files revalidate', () => {
    // favicon/fonts/media/theme-init.js live at root → location / (no-cache).
    // immutable anywhere else would pin unhashed files across redeploys.
    expect(blocks.filter((b) => b.match !== '/assets/' && b.body.includes('immutable'))).toEqual([])
  })
})
