// Transport adapter — peels every observed backend envelope to canonical shape.
// This module is the SOLE OWNER of envelope peeling: generic collection/singleton
// keys live here (peelToCanonical, used by apiFetch), endpoint-specific shapes
// live in src/lib/resources/*. Pages consume apiFetch / resource fetchers —
// exported helpers are for contract tests and resource modules only.
// Shapes covered (6+ variants across Models/Deployments/Training/Datasets/Quantization/ApiKeys/Observability/GpuCatalog):
//   bare T / T[],
//   { data: T } / { data: T[] },
//   { success, data: T } / { success, data: T[] },
//   { data: { data: T } } / { data: { data: T[] } },
//   { data: { data: { data: T } } } (defensive),
//   { key: T[] } / { data: { key: T[] } } / { success, data: { key: T[] } } / { data: { data: { key: T[] } } },
//   pagination wrappers { key: T[], total/pagination } / { data: T[], total } (array extracted, meta ignored),
//   keyed singletons { model | version | deployment | dataset | job | … : T } → T
//     (incl. key-specific guard exceptions: plan/result/estimate/catalog carry no id/name).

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

/**
 * Canonical peeler — the one function apiFetch runs every JSON response through.
 * Order of attempts after the generic {data} envelope is stripped:
 *   1. bare array passthrough
 *   2. known collection keys ({ models: [...] } → [...]) — see collectionKeys
 *   3. single lone array property ({ options: [...] } → [...])
 *   4. known singleton keys ({ deployment: {...} } → {...}) — keyed values must
 *      carry an id-ish field, except the keys listed in SINGLETON_ALWAYS
 *      (plan/result/estimate/catalog are id-less domain objects).
 *   5. lone object property with an id
 * Callers that need an endpoint-specific shape the generic rules cannot express
 * belong in src/lib/resources/<resource>.ts — do not extend this with per-endpoint
 * logic, only with keys proven across the mock handlers AND the contract doc.
 */
export function peelToCanonical<T>(raw: unknown): T {
  let cur: unknown = peelEnvelope<unknown>(raw)
  if (Array.isArray(cur)) return cur as T
  if (typeof cur !== 'object' || cur === null || Array.isArray(cur)) return cur as T

  // Collection keys observed across backend envelopes
  const collectionKeys = [
    'models',
    'versions',
    'deployments',
    'datasets',
    'jobs',
    'trainingJobs',
    'keys',
    'gpus',
    'gpuTypes',
    'specs',
    'items',
    'usage',
    'records',
    'orgs',
    'users',
  ]
  for (const k of collectionKeys) {
    const v = (cur as Record<string, unknown>)[k]
    if (Array.isArray(v)) return v as unknown as T
  }

  // Generic array detection: single array property alone or with pagination meta
  const keys = Object.keys(cur as Record<string, unknown>)
  const arrayKeys = keys.filter((k) => Array.isArray((cur as Record<string, unknown>)[k]))
  if (arrayKeys.length === 1) {
    const onlyKey = arrayKeys[0]!
    const otherKeys = keys.filter((k) => k !== onlyKey)
    const metaLookup: Record<string, true> = {
      total: true,
      count: true,
      pagination: true,
      page: true,
      pageSize: true,
      limit: true,
      offset: true,
      success: true,
    }
    if (otherKeys.length === 0 || otherKeys.every((k) => metaLookup[k])) {
      return (cur as Record<string, unknown>)[onlyKey] as unknown as T
    }
  }

  // Singleton keys — id-less domain objects that must always peel to their value.
  const singletonAlways: Record<string, true> = {
    plan: true, // POST /sizing/plan → { plan: DeploymentPlan } (no id/name on the plan)
    result: true, // POST /sizing/validate-override → { result: { valid, plan?, code?, suggestions? } }
    estimate: true, // POST /sizing/serverless-estimate → { estimate: ServerlessEstimate }
    quote: true, // POST /sizing/quote → { quote: MonthlyQuote } (id-less estimate object)
    catalog: true, // GET /gpu/catalog → { catalog: { specs, offerings, … }, pricing }
  }

  // Singleton keys
  const singletonKeys = [
    'model',
    'version',
    'deployment',
    'dataset',
    'job',
    'trainingJob',
    'key',
    'gpu',
    'org',
    'user',
    'payment',
    'profile',
    'summary',
    'catalog',
    'pool',
    'queue',
    'config',
    'capacity',
    'runtimes',
    'blob',
    'artifact',
    'plan',
    'result',
    'estimate',
    'quote',
  ]
  for (const k of singletonKeys) {
    const v = (cur as Record<string, unknown>)[k]
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const rec = v as Record<string, unknown>
      if (
        'id' in rec ||
        'lifecycleState' in rec ||
        'prefix' in rec ||
        'name' in rec ||
        k === 'user' ||
        k === 'org' ||
        singletonAlways[k]
      ) {
        return v as unknown as T
      }
    }
  }

  if (keys.length === 1) {
    const v = (cur as Record<string, unknown>)[keys[0]!]
    if (v && typeof v === 'object' && !Array.isArray(v) && 'id' in (v as Record<string, unknown>)) {
      return v as unknown as T
    }
  }

  return cur as T
}
