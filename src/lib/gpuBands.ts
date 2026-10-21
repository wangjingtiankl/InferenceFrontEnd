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

export type GpuBand = {
  key: GpuBandKey
  /** Published rate in CNY per card-hour (1 card-hour = 1 GPU-hour). */
  rateCnyPerCardHour: number
  /** Declared VRAM floor in GB — the band's capability floor (docs/pricing.md §2). */
  minVramGb: number
}

/** Cheapest → most expensive. The published card has no other order. */
export const GPU_BAND_ORDER: readonly GpuBandKey[] = ['24G', '48G', '80G', '96G', '80G-H']

/** The five published bands and their rates (ADR-0036 decision 2). */
export const GPU_BANDS: Readonly<Record<GpuBandKey, GpuBand>> = {
  '24G': { key: '24G', rateCnyPerCardHour: 2.6, minVramGb: 24 },
  '48G': { key: '48G', rateCnyPerCardHour: 5.5, minVramGb: 48 },
  '80G': { key: '80G', rateCnyPerCardHour: 18, minVramGb: 80 },
  // 96G 与 80G 同费率（owner 裁定 2026-10-16 / 后端 gh #220）：H20 原本按 80G 那行收费，
  // 拆成独立档是为了让 96 GB 卡有自己的下限，不是为了改价。因此它在
  // GPU_BAND_ORDER 里贴着 80G 放（同价相邻），且**可以**按显存下限推断 —— 96G 是容量档；
  // 80G-H 是 HBM 品质档，同样 80 GB 却绝不能被一张匿名卡推断命中。
  '96G': { key: '96G', rateCnyPerCardHour: 18, minVramGb: 96 },
  '80G-H': { key: '80G-H', rateCnyPerCardHour: 33, minVramGb: 80 },
}
