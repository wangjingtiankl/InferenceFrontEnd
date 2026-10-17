// GPU capability bands — the ADR-0036 rate card, demoted by ADR-0041 to the
// **internal cost ledger** + Track B price basis (NOT a customer-facing unit;
// every tenant-facing display here is gated on `metered-eligibility`). The
// customer-facing unit is the reserved endpoint package (band × duration).
// React-free leaf (same contract as @/lib/states): pages, the deploy picker and
// the operator pricing surfaces read every band figure from here.
//
// The tenant catalog wire carries {id,name,vramGb} only (issue 11 — no provider
// identity, no source cost, and the published rate is per band, never per card).
// A catalog card therefore resolves to its band locally: the published member map
// first, then the band whose declared VRAM floor the card satisfies. 80G-H is
// membership-only (≥ 80 GB HBM, top-tier datacenter) and is never inferred, so an
// unnamed 80 GB card is published as 80G rather than at a rate it does not bill.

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

/** Upper-case catalog id → band: the published member cards (ADR-0036 `membership`). */
const PUBLISHED_CARD_BANDS: Readonly<Record<string, GpuBandKey>> = {
  RTX4090: '24G',
  RTX4090D: '24G',
  A10G: '24G',
  'RTX4090-48GB': '48G',
  'RTXA6000-48GB': '48G',
  L20: '48G',
  L40S: '48G',
  'A100-80GB': '80G',
  'A800-80GB': '80G',
  // H20 是 96 GB 卡，2026-10-16 起单列 96G 档（后端 gh #220）；此前它挂在 80G 行上，
  // 那正是拆档要停掉的借用。suanli 给同一张卡拼了带显存的 id，一并映射，否则
  // 控制台的卡选择器按目录 id 查档时会查不到。
  H20: '96G',
  'H20-96GB': '96G',
  'H800-80GB': '80G',
  'H100-80GB': '80G-H',
}

/** 只能靠成员表命中、绝不由显存下限推断的档（品质档，不是容量档）。 */
const HBM_ONLY: GpuBandKey = '80G-H'

/**
 * Resolve an offered catalog card to its band. Named members resolve by membership
 * (that is what makes H100 an 80G-H while every other 80 GB card is an 80G); any
 * other card resolves by the highest VRAM floor it meets, never to 80G-H.
 * `undefined` when the card's size is unknown — callers show no band rather than
 * a guessed one.
 */
export function resolveGpuBand(cardId: string, vramMb: number): GpuBand | undefined {
  const named = PUBLISHED_CARD_BANDS[cardId.trim().toUpperCase()]
  if (named) return GPU_BANDS[named]
  if (!Number.isFinite(vramMb) || vramMb <= 0) return undefined
  const vramGb = vramMb / 1024
  let floor: GpuBand | undefined
  for (const key of GPU_BAND_ORDER) {
    const band = GPU_BANDS[key]
    if (band.key === HBM_ONLY) continue
    if (vramGb >= band.minVramGb) floor = band
  }
  return floor
}
