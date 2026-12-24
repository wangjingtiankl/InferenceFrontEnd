// GENERATED FILE — do not edit by hand.
//
// The platform's GPU capability band rates (ADR-0036): one card-hour
// rate per band, and the display order (cheapest → most expensive).
//
// Regenerate (in the backend repo): pnpm exec tsx scripts/gpu-band-rates.ts
// Verify     (in the console repo): pnpm check:gpu-bands

export const GPU_BAND_TABLE = {
  order: ['11G', '12G-L', '12G', '32G-V', '24G', '24G-A', '32G', '48G', '84G', '96G-P', '80G', '96G', '80G-H'],
  rates: {
    '11G': 0.77,
    '12G-L': 1.12,
    '12G': 1.96,
    '32G-V': 2.32,
    '24G': 2.6,
    '24G-A': 2.94,
    '32G': 4.55,
    '48G': 5.5,
    '84G': 9.52,
    '96G-P': 12.32,
    '80G': 18,
    '96G': 18,
    '80G-H': 33,
  },
} as const
