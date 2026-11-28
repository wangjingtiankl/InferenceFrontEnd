import { GPU_BAND_TABLE } from './gpuBands.generated'

export type GpuBandKey = keyof typeof GPU_BAND_TABLE.rates

export const GPU_BAND_ORDER: readonly GpuBandKey[] = GPU_BAND_TABLE.order

export const GPU_BANDS: Readonly<Record<GpuBandKey, number>> = GPU_BAND_TABLE.rates
