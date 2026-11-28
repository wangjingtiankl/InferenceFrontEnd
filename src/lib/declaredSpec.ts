import type { DeclaredSpec } from '@/types/api'

export function readDeclaredSpec(row: unknown): DeclaredSpec | null {
  if (!row || typeof row !== 'object') return null
  if (!('declaredSpec' in row)) return null
  const raw = row.declaredSpec
  if (!raw || typeof raw !== 'object') return null
  if (!('peakConcurrency' in raw)) return null
  const peakConcurrency = Number(raw.peakConcurrency)
  if (!Number.isFinite(peakConcurrency)) return null
  if ('speedRtf' in raw) {
    const speedRtf = Number(raw.speedRtf)
    if (!Number.isFinite(speedRtf)) return null
    return { speedRtf, peakConcurrency }
  }
  if (!('speedTps' in raw) || !('contextLength' in raw)) return null
  const speedTps = Number(raw.speedTps)
  const contextLength = Number(raw.contextLength)
  if (!Number.isFinite(speedTps) || !Number.isFinite(contextLength)) return null
  return { speedTps, contextLength, peakConcurrency }
}

export function formatDeclaredSpec(spec: DeclaredSpec): string {
  if ('speedRtf' in spec) return `${spec.speedRtf}× RTF · ${spec.peakConcurrency}×`
  return `${spec.speedTps} tok/s · ${spec.contextLength} ctx · ${spec.peakConcurrency}×`
}
