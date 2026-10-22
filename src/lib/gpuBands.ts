// GPU capability bands — the ADR-0036 rate card, demoted by ADR-0041 to the
// **internal cost ledger** + Track B price basis (NOT a customer-facing unit;
// every tenant-facing display here is gated on `metered-eligibility`). The
// customer-facing unit is the reserved endpoint package (band × duration).
// React-free leaf (same contract as @/lib/states): pages, the deploy picker and
// the operator pricing surfaces read every band figure from here.
//
// The tenant catalog wire carries {id,name,vramGb} only (issue 11 — no provider
// identity, no source cost, and the published rate is per band, never per card).

/** One published capability band. The band is a commitment, not a SKU. */
export type GpuBandKey = '24G' | '48G' | '80G' | '80G-H' | '96G'

/** Cheapest → most expensive. The published card has no other order. */
export const GPU_BAND_ORDER: readonly GpuBandKey[] = ['24G', '48G', '80G', '96G', '80G-H']

/** The five published bands and their rates in CNY per card-hour
 *  (1 card-hour = 1 GPU-hour) — ADR-0036 decision 2. */
export const GPU_BANDS: Readonly<Record<GpuBandKey, number>> = {
  '24G': 2.6,
  '48G': 5.5,
  '80G': 18,
  // 96G 与 80G 同费率（owner 裁定 2026-10-16 / 后端 gh #220）：H20 原本按 80G 那行收费，
  // 拆成独立档是为了让 96 GB 卡有自己的下限，不是为了改价。因此它在
  // GPU_BAND_ORDER 里贴着 80G 放（同价相邻）—— 96G 是容量档；80G-H 是 HBM 品质档，
  // 同样 80 GB 却绝不能被一张匿名卡当成 80G-H 命中。
  '96G': 18,
  '80G-H': 33,
}
