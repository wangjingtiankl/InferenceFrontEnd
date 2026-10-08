// Deploy-wizard scope constants (ADR-0045) — frontend-only topology honesty.
// No backend field carries interconnect: the label is matched on the catalog
// gpuType id/name. ADR-0045 decision 5: the fleet's multi-card chassis are
// PCIe (SYS cross-NUMA, no NVLink/P2P) and that distinction must surface on
// the offer, because a multi-card TP run over PCIe pays real throughput.

export type Interconnect = 'nvlink' | 'pcie'

// NVLink-capable types (NVLink in the name, H20 class); everything else on the
// known PCIe roster (4090/5090/L20/A100/A800/H800) is PCIe. Unknown types omit
// the badge rather than guess.
const NVLINK_RE = /nvlink|h20/i
const PCIE_RE = /4090|5090|l20|a100|a800|h800/i

export function interconnectForGpuType(gpuType: string): Interconnect | null {
  if (NVLINK_RE.test(gpuType)) return 'nvlink'
  if (PCIE_RE.test(gpuType)) return 'pcie'
  return null
}

/** Reserved spans single-node formations only (ADR-0045 decision 5). */
export const CARD_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8] as const

/** Plan-topology summary — `8× 48G · TP=8`; PP shown only when >1. Wire
 *  plan fields are optional (generated schema) — missing ones render '—'. */
export function planTopology(plan: {
  gpuType?: string
  gpuCount?: number
  tensorParallelSize?: number | null
  pipelineParallelSize?: number | null
}): string {
  const parts = [`${plan.gpuType ?? '—'}×${plan.gpuCount ?? '—'}`]
  if ((plan.tensorParallelSize ?? 1) > 1) parts.push(`TP=${plan.tensorParallelSize}`)
  if ((plan.pipelineParallelSize ?? 1) > 1) parts.push(`PP=${plan.pipelineParallelSize}`)
  return parts.join(' · ')
}
