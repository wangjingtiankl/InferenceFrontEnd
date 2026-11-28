
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function peelEnvelope<T>(raw: unknown): T {
  let cur: unknown = raw
  for (let i = 0; i < 4; i++) {
    if (!isRecord(cur)) break
    if (!('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d === undefined || d === cur) break
    if (d === null) break
    const wasSuccessEnvelope = 'success' in cur
    cur = d
    if (wasSuccessEnvelope) break
  }
  return cur as T
}
