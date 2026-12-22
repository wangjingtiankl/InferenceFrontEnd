// GENERATED FILE — do not edit by hand.
//
// The platform's GPU capability band rates (ADR-0036): one card-hour
// rate per band, and the display order (cheapest → most expensive).
//
// Regenerate (in the backend repo): pnpm exec tsx scripts/gpu-band-rates.ts
// Verify     (in the console repo): pnpm check:gpu-bands

export const GPU_BAND_TABLE = {
  order: ['24G', '32G', '48G', '96G-P', '80G', '96G', '80G-H'],
  rates: {
    '24G': 2.6,
    '32G': 4.55,
    '48G': 5.5,
    '96G-P': 12.32,
    '80G': 18,
    '96G': 18,
    '80G-H': 33,
  },
} as const
