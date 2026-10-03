// Mock API middleware — mounted inside Vite's dev/preview server before the
// proxy, so with VITE_MOCK=true the 30 API prefixes never reach :3000.

import type { IncomingMessage, ServerResponse } from 'node:http'
import { matchRoute, parseCookies, readBody, fail, json, type Ctx, type Route } from './router.js'
import { startTicker } from './machines.js'
import type { Db } from './db.js'
import { coreRoutes } from './handlers/core.js'
import { registryRoutes } from './handlers/registry.js'
import { mlopsRoutes } from './handlers/mlops.js'
import { acquisitionRoutes } from './handlers/acquisition.js'
import { announcementsRoutes } from './handlers/announcements.js'
import { gatewayRoutes } from './handlers/gateway.js'

export const API_PREFIXES = [
  '/auth', '/orgs', '/billing', '/orders', '/balances', '/acquisition', '/audit', '/notifications', '/api-keys', '/webhooks',
  '/health', '/ready', '/models', '/deployments', '/training', '/eval', '/datasets', '/gpu',
  '/sizing', '/dispatch', '/pool', '/queue', '/quantization', '/v1', '/observability',
  '/artifacts', '/hub-import', '/catalog', '/announcements', '/admin',
] as const

const BLOB_PREFIX = '/__mock/blob/'
const BLOB_PART_PREFIX = '/__mock/blob-part/'

function isApiPath(pathname: string): boolean {
  if (pathname.startsWith(BLOB_PREFIX) || pathname.startsWith(BLOB_PART_PREFIX)) return true
  return (API_PREFIXES as readonly string[]).some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}?`))
}

function isDocumentNavigation(req: IncomingMessage): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const accept = req.headers.accept
  return typeof accept === 'string' && accept.includes('text/html')
}

export type MockMiddleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void
export type MockMiddlewareWithStop = MockMiddleware & { stop: () => void }

export function createMockMiddleware(db: Db, routes: Route[] = allRoutes()): MockMiddlewareWithStop {
  const stopTicker = startTicker(db)

  const middleware: MockMiddlewareWithStop = async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://mock.local')
    const pathname = url.pathname

    if (!isApiPath(pathname) || isDocumentNavigation(req)) {
      next()
      return
    }

    try {
      // Blob sink for the presigned-PUT leg of the upload flow (any method).
      if (pathname.startsWith(BLOB_PREFIX)) {
        await handleBlob(db, req, res, pathname)
        return
      }
      // Multipart part-PUT sink — stores the etag list-parts/complete read back.
      if (pathname.startsWith(BLOB_PART_PREFIX)) {
        await handleBlobPart(db, req, res, pathname)
        return
      }

      const method = (req.method ?? 'GET').toUpperCase()
      const match = matchRoute(routes, method, pathname)
      if (!match) {
        json(resToCtx(req, res, url), 404, { success: false, error: { code: 'core.NOT_FOUND', message: `No mock route for ${method} ${pathname}` } })
        return
      }

      const hasBody = method !== 'GET' && method !== 'HEAD'
      const body = hasBody ? await readBody(req) : null
      const cookies = parseCookies(req)
      const session = cookies['session'] ? db.sessions.get(cookies['session']) : undefined
      const user = session && session.expiresAt > db.now() ? (db.users.find((u) => u.id === session.userId) ?? null) : null

      // Session gate (frontend-contract §2 parity): every non-public route
      // requires a live session — an anonymous curl used to read /models or
      // /api-keys straight off the mock, where the real backend answers
      // 401 auth.UNAUTHENTICATED. Routes flagged `public` opt out: /ready
      // /health, /auth/*, the announcements board, and /v1/* (gateway routes
      // do their own Bearer sk-* auth). The blob sinks above stay cookie-less
      // by design — they are the presigned-PUT legs.
      if (!match.route.public && !user) {
        fail({ req, res } as Ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
        return
      }

      // requestIdMiddleware parity: every /v1/* response carries x-request-id,
      // and gateway errors echo it back as error.request_id.
      const requestId = pathname.startsWith('/v1/')
        ? `req_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
        : undefined
      if (requestId) res.setHeader('x-request-id', requestId)

      const ctx: Ctx = {
        req,
        res,
        method,
        path: pathname,
        query: url.searchParams,
        params: match.params,
        body,
        cookies,
        db,
        user,
        requestId,
      }
      await match.route.handler(ctx)
      if (!res.writableEnded) {
        fail(ctx, 500, 'core.INTERNAL_ERROR', `Handler for ${method} ${pathname} did not respond`)
      }
    } catch (e) {
      if (!res.writableEnded) {
        fail({ req, res } as Ctx, 500, 'core.INTERNAL_ERROR', e instanceof Error ? e.message : 'Unexpected mock error')
      }
    }
  }

  middleware.stop = stopTicker
  return middleware
}

export function allRoutes(): Route[] {
  return [...coreRoutes, ...registryRoutes, ...mlopsRoutes, ...acquisitionRoutes, ...announcementsRoutes, ...gatewayRoutes]
}

async function handleBlob(db: Db, req: IncomingMessage, res: ServerResponse, pathname: string): Promise<void> {
  const sha256 = pathname.slice(BLOB_PREFIX.length)
  if (req.method === 'PUT') {
    // Consume the body (model weights in the real flow); record size for complete/.
    let size = 0
    for await (const chunk of req) size += (chunk as Buffer).length
    const existing = db.blobs.get(sha256)
    if (existing) existing.sizeBytes = size
    else db.blobs.set(sha256, { sha256, orgId: 'unknown', sizeBytes: size, refcount: 0, createdAt: new Date(db.now()).toISOString() })
    res.statusCode = 200
    res.setHeader('ETag', `"${sha256.slice(0, 16)}"`)
    res.end()
    return
  }
  if (req.method === 'GET') {
    const blob = db.blobs.get(sha256)
    if (!blob) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ success: false, error: { code: 'artifact-storage.BLOB_NOT_FOUND', message: 'Blob not PUT yet' } }))
      return
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/octet-stream')
    res.end(`mock-blob:${sha256}:${blob.sizeBytes}`)
    return
  }
  res.statusCode = 405
  res.end()
}

// PUT /__mock/blob-part/{uploadId}/{partNumber} — presigned part sink for the
// multipart flow. Records {partNumber, etag, size} under `${uploadId}:${n}` and
// returns the etag verbatim in the ETag response header like S3 does.
async function handleBlobPart(db: Db, req: IncomingMessage, res: ServerResponse, pathname: string): Promise<void> {
  const rest = pathname.slice(BLOB_PART_PREFIX.length)
  const slash = rest.indexOf('/')
  const uploadId = slash >= 0 ? rest.slice(0, slash) : ''
  const partNumber = slash >= 0 ? Number(rest.slice(slash + 1)) : NaN
  if (req.method !== 'PUT' || !uploadId || !Number.isInteger(partNumber) || partNumber < 1 || !db.mpuUploads.has(uploadId)) {
    res.statusCode = req.method === 'PUT' ? 404 : 405
    res.end()
    return
  }
  let size = 0
  for await (const chunk of req) size += (chunk as Buffer).length
  const etag = `"${uploadId.slice(5, 13)}-${partNumber}-${size.toString(16)}"`
  db.mpuParts.set(`${uploadId}:${partNumber}`, { partNumber, etag, size })
  res.statusCode = 200
  res.setHeader('ETag', etag)
  res.end()
}

// Minimal ctx for error paths that never touch body/query handlers.
function resToCtx(req: IncomingMessage, res: ServerResponse, url: URL): Ctx {
  return {
    req,
    res,
    method: (req.method ?? 'GET').toUpperCase(),
    path: url.pathname,
    query: url.searchParams,
    params: {},
    body: null,
    cookies: {},
    db: null as unknown as Db,
    user: null,
  }
}
