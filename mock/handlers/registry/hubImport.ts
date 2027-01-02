
import { fail, ok, sleep, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { ModelRow, ModelVersionRow } from '../../rows'
import { bodyObject, detectFromName, requireFields, resolveOrg } from '../util'

export const registryHubImportRoutes: Route[] = [
  {
    method: 'POST',
    pattern: '/hub-import/models',
    handler: async (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['source'])) return
      const raw = String(b.source)
      const urlMatch = /modelscope\.cn\/models\/([^?#]+)/.exec(raw)
      const repoId = (urlMatch?.[1] ?? raw).replace(/^\/+|\/+$/g, '')
      if (!/^[^/]+\/[^/]+$/.test(repoId)) {
        fail(ctx, 400, 'hub-import.HUB_INVALID_SOURCE', 'hub source must be a `{ns}/{name}` repo id or a hub URL')
        return
      }
      const rawIncludePaths = b.includePaths
      const includePaths = Array.isArray(rawIncludePaths)
        ? rawIncludePaths.filter((p): p is string => typeof p === 'string' && p.length > 0)
        : undefined
      if (rawIncludePaths !== undefined && (!Array.isArray(rawIncludePaths) || includePaths!.length !== rawIncludePaths.length || includePaths!.length === 0)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', 'includePaths must be a non-empty array of repo-relative paths')
        return
      }
      if (!includePaths && repoId.split('/')[1]!.toLowerCase().includes('multi-variant')) {
        fail(ctx, 422, 'hub-import.HUB_INCOMPLETE_REPO', 'repo has multiple independent variants; re-run import with includePaths set to one of details.choices', {
          suggestions: ['re-run import with includePaths set to one of details.choices'],
          choices: [
            {
              id: 'safetensors',
              kind: 'safetensors',
              label: 'Safetensors',
              fileCount: 2,
              totalBytes: 1_572_864,
              includePaths: ['safetensors/model.safetensors', 'safetensors/config.json'],
            },
            {
              id: 'gguf-q4',
              kind: 'gguf',
              label: 'GGUF Q4_K_M',
              quantization: 'Q4_K_M',
              fileCount: 1,
              totalBytes: 2_212_251_648,
              includePaths: ['gguf/model-q4_k_m.gguf'],
            },
          ],
        })
        return
      }
      const started = ctx.db.now()
      await sleep(1200)
      const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 200) : repoId.split('/')[1]!
      const now = isoNow(ctx.db.now)
      const model: ModelRow = {
        id: newId('mdl'),
        orgId: org.orgId,
        name,
        description: `Imported from ModelScope ${repoId}`,
        defaultVersionId: null,
        lifecycleState: 'active',
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.models.push(model)
      const stagedFiles = 3
      const hubFiles = 7
      const version: ModelVersionRow = {
        id: newId('ver'),
        orgId: org.orgId,
        modelId: model.id,
        versionNumber: 1,
        tag: typeof b.tag === 'string' ? b.tag : null,
        lifecycleState: 'available',
        visibility: 'private',
        manifestUri: `models/${org.orgId}/${model.id}/1/manifest.json`,
        detectionResult: detectFromName(name),
        detectedAt: now,
        lineageType: 'upload',
        source: 'hub',
        hubRef: `${repoId}@master`,
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.versions.push(version)
      model.defaultVersionId = version.id
      ok(ctx, 200, {
        model,
        version,
        detection: version.detectionResult,
        hubRef: version.hubRef,
        stagedFiles,
        hubFiles,
        stagedBytes: 1_572_864,
        hubBytes: 2_212_251_648,
        durationMs: ctx.db.now() - started,
        ...(includePaths
          ? {
              selectedVariant: {
                id: includePaths[0]!.split('/')[0]!,
                kind: includePaths[0]!.startsWith('gguf') ? 'gguf' : 'safetensors',
                label: includePaths[0]!.startsWith('gguf') ? 'GGUF' : 'Safetensors',
                fileCount: includePaths.length,
                totalBytes: 1_572_864,
                includePaths,
              },
            }
          : {}),
      })
    },
  },
]
