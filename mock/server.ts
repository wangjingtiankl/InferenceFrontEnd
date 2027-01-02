import type { IncomingMessage, ServerResponse } from 'node:http'
import { matchRoute, parseCookies, readBody, fail, json, type Ctx, type Route } from './router.js'
import { startTicker } from './machines.js'
import type { Db } from './rows.js'
import { coreAuthRoutes } from './handlers/core/auth.js'
import { coreOrgRoutes } from './handlers/core/orgs.js'
import { coreKeyNotifyRoutes } from './handlers/core/keysNotify.js'
import { coreAuditRoutes } from './handlers/core/audit.js'
import { registryModelRoutes } from './handlers/registry/models.js'
import { registryArtifactRoutes } from './handlers/registry/artifacts.js'
import { registrySizingRoutes } from './handlers/registry/sizing.js'
import { registryDedicatedProfileRoutes } from './handlers/registry/dedicatedProfiles.js'
import { registryDedicatedCatalogRoutes } from './handlers/registry/dedicatedModels.js'
import { registryDeploymentRoutes } from './handlers/registry/deployments.js'
import { registryHubImportRoutes } from './handlers/registry/hubImport.js'
import { mlopsDatasetRoutes } from './handlers/mlops/datasets.js'
import { mlopsTrainingRoutes } from './handlers/mlops/training.js'
import { mlopsEvalRoutes } from './handlers/mlops/eval.js'
import { mlopsBillingRoutes } from './handlers/mlops/billing.js'
import { mlopsContractRoutes } from './handlers/mlops/contracts.js'
import { mlopsProjectRoutes } from './handlers/mlops/projects.js'
import { mlopsObservabilityRoutes } from './handlers/mlops/observability.js'
import { acquisitionRoutes } from './handlers/acquisition.js'
import { announcementsRoutes } from './handlers/announcements.js'
import { gatewayRoutes } from './handlers/gateway.js'

const BLOB_PREFIX = '/__mock/blob/'
const BLOB_PART_PREFIX = '/__mock/blob-part/'

function isApiPath(pathname: string): boolean {
  if (pathname.startsWith(BLOB_PREFIX) || pathname.startsWith(BLOB_PART_PREFIX)) return true
  return pathname === '/api' || pathname.startsWith('/api/') || pathname === '/health' || pathname === '/ready'
}

type MockMiddleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void
type MockMiddlewareWithStop = MockMiddleware & { stop: () => void }

export function createMockMiddleware(db: Db, routes: Route[] = allRoutes()): MockMiddlewareWithStop {
  const stopTicker = startTicker(db)

  const middleware: MockMiddlewareWithStop = async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://mock.local')
    const pathname = url.pathname

    if (!isApiPath(pathname)) {
      next()
      return
    }

    try {
      if (pathname.startsWith(BLOB_PREFIX)) {
        await handleBlob(db, req, res, pathname)
        return
      }
      if (pathname.startsWith(BLOB_PART_PREFIX)) {
        await handleBlobPart(db, req, res, pathname)
        return
      }

      const method = (req.method ?? 'GET').toUpperCase()
      const routePath = pathname === '/api' ? '/' : pathname.startsWith('/api/') ? pathname.slice('/api'.length) : pathname
      const match = matchRoute(routes, method, routePath)
      if (!match) {
        json(resToCtx(req, res, url), 404, {
          success: false,
          error: {
            code: 'mock.ROUTE_NOT_MOCKED',
            message:
              `No mock route for ${method} ${pathname} — the MOCK does not serve this path. ` +
              `Either the backend added it and the mock has not caught up (check the backend's openapi.yaml), or the path is wrong. ` +
              `This is the mock answering, not the backend.`,
          },
        })
        return
      }

      const hasBody = method !== 'GET' && method !== 'HEAD'
      const body = hasBody ? await readBody(req) : null
      const cookies = parseCookies(req)
      const session = cookies['session'] ? db.sessions.get(cookies['session']) : undefined
      const user = session && session.expiresAt > db.now() ? (db.users.find((u) => u.id === session.userId) ?? null) : null

      if (!match.route.public && !user) {
        fail({ req, res } as Ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
        return
      }

      const requestId = routePath.startsWith('/v1/')
        ? `req_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
        : undefined
      if (requestId) res.setHeader('x-request-id', requestId)

      const ctx: Ctx = {
        req,
        res,
        method,
        path: routePath,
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
  return [
    ...coreAuthRoutes,
    ...coreOrgRoutes,
    ...coreKeyNotifyRoutes,
    ...coreAuditRoutes,
    ...registryModelRoutes,
    ...registryArtifactRoutes,
    ...registrySizingRoutes,
    ...registryDedicatedProfileRoutes,
    ...registryDedicatedCatalogRoutes,
    ...registryDeploymentRoutes,
    ...registryHubImportRoutes,
    ...mlopsDatasetRoutes,
    ...mlopsTrainingRoutes,
    ...mlopsEvalRoutes,
    ...mlopsBillingRoutes,
    ...mlopsContractRoutes,
    ...mlopsProjectRoutes,
    ...mlopsObservabilityRoutes,
    ...acquisitionRoutes,
    ...announcementsRoutes,
    ...gatewayRoutes,
  ]
}

async function handleBlob(db: Db, req: IncomingMessage, res: ServerResponse, pathname: string): Promise<void> {
  const sha256 = pathname.slice(BLOB_PREFIX.length)
  if (req.method === 'PUT') {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
      chunks.push(chunk as Buffer)
      size += (chunk as Buffer).length
    }
    const existing = db.blobs.get(sha256)
    if (existing) existing.sizeBytes = size
    else db.blobs.set(sha256, { sha256, orgId: 'unknown', sizeBytes: size, refcount: 0, createdAt: new Date(db.now()).toISOString() })
    db.blobContents.set(sha256, Buffer.concat(chunks).toString('utf8'))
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
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    chunks.push(chunk as Buffer)
    size += (chunk as Buffer).length
  }
  const etag = `"${uploadId.slice(5, 13)}-${partNumber}-${size.toString(16)}"`
  db.mpuParts.set(`${uploadId}:${partNumber}`, { partNumber, etag, size })
  db.mpuPartTexts.set(`${uploadId}:${partNumber}`, Buffer.concat(chunks).toString('utf8'))
  res.statusCode = 200
  res.setHeader('ETag', etag)
  res.end()
}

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
