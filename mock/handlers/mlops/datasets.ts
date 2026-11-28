// Datasets — list/create. Split from handlers/mlops.ts (#37).

import { fail, ok, type Route } from '../../router'
import { newId, isoNow } from '../../db'
import type { DatasetRow } from '../../rows'
import { bodyObject, notFoundInOrg, requireActiveProject, requireFields, resolveOrg } from '../util'

export const mlopsDatasetRoutes: Route[] = [
  // ── Datasets ──
  {
    method: 'GET',
    pattern: '/datasets',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const limit = Math.min(100, Number(ctx.query.get('limit') ?? 20) || 20)
      const rows = ctx.db.datasets.filter((d) => d.orgId === org.orgId && !d.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      ok(ctx, 200, { datasets: rows.slice(0, limit), total: rows.length })
    },
  },
  {
    method: 'POST',
    pattern: '/datasets',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name', 'format', 'manifestUri'])) return
      const format = String(b.format)
      if (!['jsonl', 'csv', 'parquet', 'hf_dataset'].includes(format)) {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `format must be jsonl|csv|parquet|hf_dataset (got ${format})`)
        return
      }
      // gh #199 — optional client-project attribution (404 foreign / 409 archived).
      let projectId: string | null = null
      if (b.projectId !== undefined) {
        const project = requireActiveProject(ctx, org.orgId, b.projectId)
        if (!project) return
        projectId = project.id
      }
      const now = isoNow(ctx.db.now)
      const dataset: DatasetRow = {
        id: newId('ds'),
        orgId: org.orgId,
        name: String(b.name),
        format: format as DatasetRow['format'],
        schema: (b.schema as DatasetRow['schema'] | undefined) ?? { fields: {} },
        rowCount: Number(b.rowCount ?? 0) || 0,
        manifestUri: String(b.manifestUri),
        projectId,
        createdAt: now,
        updatedAt: now,
      }
      ctx.db.datasets.push(dataset)
      ok(ctx, 200, { dataset })
    },
  },
  {
    method: 'GET',
    pattern: '/datasets/:datasetId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const dataset = ctx.db.datasets.find(
        (d) => d.id === ctx.params.datasetId && d.orgId === org.orgId && !d.deletedAt,
      )
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      ok(ctx, 200, { dataset })
    },
  },
  {
    method: 'DELETE',
    pattern: '/datasets/:datasetId',
    handler: (ctx) => {
      const org = resolveOrg(ctx)
      if (!org.ok) return
      const dataset = ctx.db.datasets.find((d) => d.id === ctx.params.datasetId && d.orgId === org.orgId)
      if (!dataset) return void notFoundInOrg(ctx, 'training-lifecycle.DATASET_NOT_FOUND', 'Dataset')
      const now = isoNow(ctx.db.now)
      dataset.deletedAt ??= now
      dataset.updatedAt = now
      ok(ctx, 200, { deleted: true })
    },
  },
]
