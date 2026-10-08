// Resource module — GET /ready health probe. React-free: pure fetcher + key builders.
// /ready is a core probe at ROOT (outside the /api namespace) — buildUrl skips
// the prefix for /health + /ready, so this call-site stays literally '/ready'.
import { apiFetch } from '@/lib/api'

export type ReadyResponse = { status: string }

export const systemKeys = {
  /** Shared non-org health-probe key (Dashboard + HealthProbe poll it via raw useQuery). */
  health: ['health-probe'] as const,
}

export function fetchReady(): Promise<ReadyResponse> {
  return apiFetch<ReadyResponse>('/ready')
}
