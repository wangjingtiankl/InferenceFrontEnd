import { qc } from '@/lib/queryClient'
import { useOrg } from '@/stores/org'
import { ACTIVE_ORG_KEY } from '@/lib/constants'

/**
 * Tenant teardown — wipes every piece of org/session-bound client state:
 * TanStack cache (queries + mutations), the org store + persisted active org,
 * stored gateway keys (sessionStorage + legacy localStorage copies), and
 * multipart upload resume entries. Called on logout, on definitive session
 * loss (refresh → 401), and after a successful login/register so an account
 * switch can't inherit the previous tenant's residue. Does NOT touch
 * useAuth.user — callers own that transition.
 */
export function teardownSession(): void {
  qc.clear()
  useOrg.setState({ orgs: [], activeOrgId: null, loading: true, error: null })
  try {
    localStorage.removeItem(ACTIVE_ORG_KEY)
    for (const store of [sessionStorage, localStorage]) {
      for (const k of Object.keys(store)) {
        // 'inference_api_key' = legacy JSON-map shape, 'inference_api_key:*' =
        // current per-org flat keys, 'upload:mpu:*' = multipart resume entries.
        if (k === 'inference_api_key' || k.startsWith('inference_api_key:') || k.startsWith('upload:mpu:')) {
          store.removeItem(k)
        }
      }
    }
  } catch {
    // storage unavailable — in-memory stores already cleared above
  }
}

/**
 * One-shot purge of the pre-sessionStorage key shape — the legacy
 * localStorage['inference_api_key'] JSON map is a plaintext bearer credential
 * that would otherwise sit on disk until the next teardown. Called once at
 * boot (main.tsx); teardownSession covers the same keys thereafter.
 */
export function purgeLegacyApiKeys(): void {
  try {
    localStorage.removeItem('inference_api_key')
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('inference_api_key:')) localStorage.removeItem(k)
    }
  } catch {
    // ignore
  }
}
