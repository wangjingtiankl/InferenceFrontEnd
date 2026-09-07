// Resource module — GET /ready health probe. React-free: pure fetcher + key builders.
import { apiFetch } from '@/lib/api'

export type ReadyResponse = { status: string }

export const systemKeys = {
  /** Shared non-org health-probe key (Dashboard + HealthProbe poll it via raw useQuery). */
  health: ['health-probe'] as unknown[],
}

export function fetchReady(): Promise<ReadyResponse> {
  return apiFetch<ReadyResponse>('/ready')
}
