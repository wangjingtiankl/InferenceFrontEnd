import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROUTE_MANIFEST } from '@/lib/nav'
import { PUBLIC_PATHS } from '@/lib/publicLocale'

const NGINX = readFileSync(join(import.meta.dirname, '../nginx.conf'), 'utf8')
const VITE = readFileSync(join(import.meta.dirname, '../vite.config.ts'), 'utf8')

const REQUIRED_PREFIXES = ['api', 'health', 'ready']

const PAGE_PATHS = [
  ...ROUTE_MANIFEST.map((r) => r.to),
  ...PUBLIC_PATHS,
  ...PUBLIC_PATHS.map((p) => `/en${p === '/' ? '' : p}`),
]

function nginxApiPrefixes(): Set<string> {
  const m = NGINX.match(/location\s*~\s*\^\/\(([^)]+)\)\(\?:\/\|\$\)/)
  if (!m) throw new Error('nginx.conf: no API location regex alternation found')
  return new Set(m[1]!.split('|'))
}

const ANCHORED_PROXY_KEY = /^\^\/([a-z0-9-]+)\(\?:\[\/\?\]\|\$\)$/

function viteProxyKeys(): string[] {
  const keys: string[] = []
  for (const m of VITE.matchAll(/^\s*'(\^?\/[^']+)':/gm)) {
    keys.push(m[1]!)
  }
  if (keys.length === 0) throw new Error('vite.config.ts: no proxy keys parsed')
  return keys
}

function viteProxyPrefixes(): Set<string> {
  const names = new Set<string>()
  for (const key of viteProxyKeys()) {
    const m = key.match(/^\^?\/([a-z0-9-]+)/)
    if (m) names.add(m[1]!)
  }
  return names
}

function viteProxyMatches(key: string, url: string): boolean {
  if (key.startsWith('^')) return new RegExp(key).test(url)
  return url.startsWith(key)
}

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
    expect([...proxied].sort()).toEqual(['api', 'health', 'ready'])
    const api = locationBlocks(NGINX).find((b) => b.match.startsWith('~ ^/('))
    expect(api).toBeDefined()
    expect(api!.body).not.toContain('text/html')
    expect(api!.body).not.toContain('index.html')
  })
})

describe('vite dev-proxy table', () => {
  it('every proxy key is boundary-anchored, like the nginx location', () => {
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
    expect(blocks.filter((b) => b.match !== '/assets/' && b.body.includes('immutable'))).toEqual([])
  })
})

describe('nginx English entry contract', () => {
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
