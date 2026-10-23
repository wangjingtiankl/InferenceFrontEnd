// GPU capability bands — the ADR-0036 rate card, demoted by ADR-0041 to the
// **internal cost ledger** + Track B price basis (NOT a customer-facing unit;
// every tenant-facing display here is gated on `metered-eligibility`). The
// customer-facing unit is the reserved endpoint package (band × duration).
// React-free leaf (same contract as @/lib/states): pages, the deploy picker and
// the operator pricing surfaces read every band figure from here.
//
// The tenant catalog wire carries {id,name,vramGb} only (issue 11 — no provider
// identity, no source cost, and the published rate is per band, never per card).
//
// The rates and the order are NOT hand-kept here: the platform owns them
// (`DEFAULT_PRICING_TABLE`), the backend's `scripts/gpu-band-rates.ts` renders
// them into `src/lib/gpuBands.generated.ts`, and the console's
// `pnpm check:gpu-bands` fails when the committed artifact drifts. One price
// table, one owner.
import { GPU_BAND_TABLE } from './gpuBands.generated'

/** One published capability band. The band is a commitment, not a SKU. */
export type GpuBandKey = keyof typeof GPU_BAND_TABLE.rates

/**
 * Cheapest → most expensive. The order is DERIVED by the generator (a stable
 * sort of the platform's band rates, cheapest first), so the two 18-CNY bands
 * keep the platform's declaration order: 96G 与 80G 同费率（owner 裁定
 * 2026-10-16 / 后端 gh #220）—— 拆成独立档是为了让 96 GB 卡有自己的下限，
 * 不是为了改价。96G 是容量档；80G-H 是 HBM 品质档，同样 80 GB 却绝不能被
 * 一张匿名卡当成 80G-H 命中。
 */
export const GPU_BAND_ORDER: readonly GpuBandKey[] = GPU_BAND_TABLE.order

/** The five published bands and their rates in CNY per card-hour
 *  (1 card-hour = 1 GPU-hour) — ADR-0036 decision 2. */
export const GPU_BANDS: Readonly<Record<GpuBandKey, number>> = GPU_BAND_TABLE.rates
