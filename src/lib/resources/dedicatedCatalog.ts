import { apiFetch } from '@/lib/api'

export type DedicatedCatalogSource = 'dedicated' | 'hot-shelf'

export type DedicatedCatalogEngine = 'vllm' | 'llama_cpp' | 'diffusers' | 'speech'

export type DedicatedCatalogEntry = {
  modelKey: string
  revision: string | null
  sources: DedicatedCatalogSource[]
  requireShelf: boolean
  onShelf: boolean
  shelfDcCount: number
  engine?: DedicatedCatalogEngine
  quantization?: string
  maxModelLen?: number
  badge?: 'dedicated'
  dedicatedTier?: string
  verifiedSingleStreamTps?: number
  verifiedTtftMs?: number
  verifiedContextTokens?: number
  verifiedConcurrency?: number
}

export type DedicatedCatalogWire = { models: DedicatedCatalogEntry[] }

export const dedicatedCatalogKeys = {
  all: (orgId: string | null) => ['dedicated-models', orgId] as const,
  list: (orgId: string | null) => ['dedicated-models', orgId, 'list'] as const,
}

export async function fetchDedicatedModels(orgId: string): Promise<DedicatedCatalogEntry[]> {
  return (await apiFetch<DedicatedCatalogWire>('/dedicated-models', { orgId })).models
}

export function curatedImportSource(modelKey: string): string {
  const segments = modelKey.split('/')
  const invalid = segments.some((seg) => {
    if (seg === '' || seg === '.' || seg === '..') return true
    return [...seg].some((ch) => {
      const code = ch.codePointAt(0) ?? 0
      return code <= 0x1f || code === 0x7f || /\s/.test(ch)
    })
  })
  if (invalid) return ''
  return `https://modelscope.cn/models/${segments.map((seg) => encodeURIComponent(seg)).join('/')}`
}
