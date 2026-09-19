// Transport adapter — peels the standard backend envelope to the data payload.
// Sole responsibility: strip `{ data: … }` / `{ success, data: … }` layers
// (the SaasKit ok() envelope, up to 4 deep defensive). NOTHING else is peeled
// here — there is no collection/singleton key guessing: a heuristic peeler
// silently drops sibling fields ({job, progress} → job) and lets a new backend
// sibling flip a fetcher's return type. Instead, every endpoint's post-envelope
// wire shape is declared at the apiFetch generic and unwrapped explicitly in
// src/lib/resources/* — additive wire changes stay additive.
// Exported helpers are for contract tests only — resource modules and stores
// get the envelope strip for free inside apiFetch.

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

// Generic envelope: peels outer { data } / { success, data } layers up to 4 deep.
// Returns innermost payload or original value if no envelope detected.
// Deterministic: only peels when `data` property exists and is not self-reference.
export function peelEnvelope<T>(raw: unknown): T {
  let cur: unknown = raw
  for (let i = 0; i < 4; i++) {
    if (!isRecord(cur)) break
    if (!('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d === undefined || d === cur) break
    // Do not peel if data is null — treat as missing envelope
    if (d === null) break
    cur = d
  }
  return cur as T
}
