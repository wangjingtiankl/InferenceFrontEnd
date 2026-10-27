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
// (backend basePath); /health /ready are root probes.
//
// The two tables must also agree on HOW they match, not only on WHICH
// prefixes they cover. nginx anchors the boundary (`^/(api|health|ready)
// (?:/|$)`), but a bare '/api' key in Vite is a PREFIX match
// (url.startsWith) — so /api-keys, the console's own page, was proxied to
// the backend and a hard navigation to it 404'd in dev while prod served the
// SPA. The suite now locks the key shape and the no-collision rule, so the
// two tables cannot drift apart again. No Accept-header disambiguation is
// needed: no page path collides with an API prefix.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROUTE_MANIFEST } from '@/lib/nav'
import { PUBLIC_PATHS } from '@/lib/publicLocale'

const NGINX = readFileSync(join(import.meta.dirname, '../nginx.conf'), 'utf8')
const VITE = readFileSync(join(import.meta.dirname, '../vite.config.ts'), 'utf8')

/** Prefixes the console actually calls — the incident-driven floor. After the
 *  namespace migration that floor is exactly the /api namespace plus the two
 *  root probes; the module routes (/models, /v1/*, …) all live under it. */
const REQUIRED_PREFIXES = ['api', 'health', 'ready']

/** Every path the console serves as a page — what a proxy key must not
 *  swallow. Detail routes (/models/:id) live under these prefixes. */
const PAGE_PATHS = [
  ...ROUTE_MANIFEST.map((r) => r.to),
  ...PUBLIC_PATHS,
  ...PUBLIC_PATHS.map((p) => `/en${p === '/' ? '' : p}`),
]

/** The alternation out of `location ~ ^/(a|b|c)(?:/|$)`. */
function nginxApiPrefixes(): Set<string> {
  const m = NGINX.match(/location\s*~\s*\^\/\(([^)]+)\)\(\?:\/\|\$\)/)
  if (!m) throw new Error('nginx.conf: no API location regex alternation found')
  return new Set(m[1]!.split('|'))
}

/** The ONE legal shape for a vite proxy key: nginx's boundary, spelled for
 *  Vite's regex keys. Vite matches a '^' key with new RegExp(key).test(url)
 *  against path+query, so the boundary has to allow '?' as well as '/' and
 *  end-of-string — otherwise `/api?x=1` would miss the API namespace. */
const ANCHORED_PROXY_KEY = /^\^\/([a-z0-9-]+)\(\?:\[\/\?\]\|\$\)$/

/** Proxy keys from vite.config.ts `server.proxy` — lines like
 *  `'^/api(?:[/?]|$)':` (or the unanchored `'/api':` this replaced). */
function viteProxyKeys(): string[] {
  const keys: string[] = []
  for (const m of VITE.matchAll(/^\s*'(\^?\/[^']+)':/gm)) {
    keys.push(m[1]!)
  }
  if (keys.length === 0) throw new Error('vite.config.ts: no proxy keys parsed')
  return keys
}

/** The prefix names the vite keys cover — 'api', 'health', 'ready'. */
function viteProxyPrefixes(): Set<string> {
  const names = new Set<string>()
  for (const key of viteProxyKeys()) {
    const m = key.match(/^\^?\/([a-z0-9-]+)/)
    if (m) names.add(m[1]!)
  }
  return names
}

/** Vite's own matcher (vite/src/node/.../proxy.ts): a '^' key is a RegExp, a
 *  string key is url.startsWith — a bare prefix. */
function viteProxyMatches(key: string, url: string): boolean {
  if (key.startsWith('^')) return new RegExp(key).test(url)
  return url.startsWith(key)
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

describe('vite dev-proxy table', () => {
  it('every proxy key is boundary-anchored, like the nginx location', () => {
    // A bare '/api' key is url.startsWith in Vite: the console's own
    // /api-keys page would be proxied to the backend and 404 on a hard
    // navigation — the drift this table must not have.
    const bare = viteProxyKeys().filter((key) => !ANCHORED_PROXY_KEY.test(key))
    expect(
      bare,
      `vite.config.ts proxy keys are not boundary-anchored: ${bare.join(', ')} — a bare prefix swallows every page under it`,
    ).toEqual([])
  })

  it('covers exactly the same prefixes as nginx', () => {
    expect([...viteProxyPrefixes()].sort()).toEqual([...nginxApiPrefixes()].sort())
  })

  it('no console page path is swallowed by a proxy key', () => {
    // The invariant the nginx table already had by anchoring, and the dev
    // table did not: a page must reach the SPA, never the backend.
    const keys = viteProxyKeys()
    const collisions = PAGE_PATHS.filter((p) => keys.some((k) => viteProxyMatches(k, p)))
    expect(
      collisions,
      `these page paths would be proxied to the backend instead of served the SPA: ${collisions.join(', ')}`,
    ).toEqual([])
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

describe('nginx English entry contract', () => {
  // The console ships TWO HTML inputs: index.html (zh, /) and en/index.html
  // (en, /en/*). The SPA under /en/* IS the English page — the language is
  // forced by the URL (src/lib/publicLocale.ts) and the English document
  // carries the English <head> (og/hreflang copy). If the edge serves the zh
  // document at /en/*, an English reader gets a Chinese tab title and a
  // Chinese share preview — the drift gh #73 was, one layer down.
  //
  // The prod edge is NOT this nginx: prod bakes the console into the caddy
  // image and serves it from the BACKEND repo's deploy/Caddyfile.prod
  // (docs/deploy.md §3.2), which mirrors these locations. Both sides are
  // guarded — this file for the compose path, the backend repo's
  // test/caddy-proxy-table.test.ts for prod.
  const blocks = locationBlocks(NGINX)

  it('/en/ subroutes fall back to the ENGLISH shell', () => {
    const en = blocks.find((b) => b.match === '/en/')
    expect(en, 'nginx.conf is missing the /en/ location').toBeDefined()
    expect(en!.body).toContain('try_files $uri $uri/ /en/index.html')
    expect(en!.body).toContain('add_header Cache-Control "no-cache"')
  })

  it('the English document itself is served no-cache', () => {
    const exact = blocks.find((b) => b.match === '= /en/index.html')
    expect(exact, 'nginx.conf is missing the exact /en/index.html location').toBeDefined()
    expect(exact!.body).toContain('add_header Cache-Control "no-cache"')
  })

  it('/en redirects to /en/', () => {
    const redirect = blocks.find((b) => b.match === '= /en')
    expect(redirect, 'nginx.conf is missing the /en redirect').toBeDefined()
    expect(redirect!.body).toContain('return 308 /en/')
  })
})
