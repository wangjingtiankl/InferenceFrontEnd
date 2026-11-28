import { qc } from '@/lib/queryClient'
import { useOrg } from '@/stores/org'
import { ACTIVE_ORG_KEY } from '@/lib/constants'
import { TENANT_KEY_PREFIXES } from '@/lib/storageKeys'

export function teardownSession(): void {
  qc.clear()
  useOrg.setState({ orgs: [], activeOrgId: null, loading: true, error: null })
  try {
    localStorage.removeItem(ACTIVE_ORG_KEY)
    for (const store of [sessionStorage, localStorage]) {
      for (const k of Object.keys(store)) {
        if (TENANT_KEY_PREFIXES.some((p) => k.startsWith(p))) {
          store.removeItem(k)
        }
      }
    }
  } catch {
  }
}
