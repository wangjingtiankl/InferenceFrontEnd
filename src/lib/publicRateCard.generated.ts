// GENERATED FILE — do not edit by hand.
//
// The platform's public rate card (ADR-0052 §公开面): the published
// price for a declared workload, with the machine left out of the wire.
//
// Regenerate (in the backend repo): pnpm exec tsx scripts/public-rate-card.ts
// Verify     (in the console repo): pnpm check:public-rate-card

export const PUBLIC_RATE_CARD = {
  publishedAt: "2026-10-25",
  sizeLadder: [0.5, 1, 3, 7, 13, 30, 40],
  contextLadder: [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144],
  concurrencyLadder: [1, 2, 4, 8, 16, 32, 64],
  durations: ["day", "week", "month", "quarter"],
  classes: {
    c1: { day: 11232, week: 61153, month: 243361, quarter: 645840 },
    c2: { day: 22464, week: 122305, month: 486721, quarter: 1291680 },
    c3: { day: 44928, week: 244609, month: 973441, quarter: 2583360 },
    c4: { day: 89856, week: 489217, month: 1946881, quarter: 5166720 },
    c5: { day: 190080, week: 1034880, month: 4118400, quarter: 10929600 },
    c6: { day: 622080, week: 3386880, month: 13478400, quarter: 35769600 },
    c7: { day: 95040, week: 517440, month: 2059200, quarter: 5464800 },
    c8: { day: 622080, week: 3386880, month: 13478400, quarter: 35769600 },
  },
  points: [
    "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1",
    "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c2", "c1", "c1", "c1",
    "c1", "c1", "c2", "c3", "c1", "c1", "c1", "c1", "c2", "c3", "c4", "c1",
    "c1", "c1", "c2", "c3", "c4", "c5", "c1", "c1", "c2", "c3", "c4", "c5",
    "c6", "c1", "c2", "c3", "c4", "c5", "c6", null, "c2", "c3", "c4", "c5",
    "c6", null, null, "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1",
    "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c2",
    "c1", "c1", "c1", "c1", "c1", "c2", "c3", "c1", "c1", "c1", "c1", "c2",
    "c3", "c4", "c1", "c1", "c1", "c2", "c3", "c4", "c5", "c1", "c1", "c2",
    "c3", "c4", "c5", "c6", "c1", "c2", "c3", "c4", "c5", "c6", null, "c2",
    "c3", "c4", "c5", "c6", null, null, "c1", "c1", "c1", "c1", "c1", "c1",
    "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1", "c1",
    "c1", "c1", "c2", "c1", "c1", "c1", "c1", "c1", "c2", "c3", "c1", "c1",
    "c1", "c1", "c2", "c3", "c4", "c1", "c1", "c1", "c2", "c3", "c4", "c5",
    "c1", "c1", "c2", "c3", "c4", "c5", "c6", "c1", "c2", "c3", "c4", "c5",
    "c6", null, "c2", "c3", "c4", "c5", "c6", null, null, "c1", "c1", "c1",
    "c1", "c1", "c1", "c2", "c1", "c1", "c1", "c1", "c1", "c2", "c2", "c1",
    "c1", "c1", "c1", "c2", "c2", "c3", "c1", "c1", "c1", "c2", "c2", "c3",
    "c4", "c1", "c1", "c2", "c2", "c3", "c4", "c7", "c1", "c2", "c2", "c3",
    "c4", "c7", "c5", "c2", "c2", "c3", "c4", "c7", "c5", "c8", "c2", "c3",
    "c4", "c7", "c5", "c8", null, "c3", "c4", "c7", "c5", "c8", null, null,
    "c2", "c2", "c2", "c2", "c2", "c2", "c2", "c2", "c2", "c2", "c2", "c2",
    "c2", "c3", "c2", "c2", "c2", "c2", "c2", "c3", "c3", "c2", "c2", "c2",
    "c2", "c3", "c3", "c4", "c2", "c2", "c2", "c3", "c3", "c4", "c5", "c2",
    "c2", "c3", "c3", "c4", "c5", "c6", "c2", "c3", "c3", "c4", "c5", "c6",
    "c8", "c3", "c3", "c4", "c5", "c6", "c8", null, "c3", "c4", "c5", "c6",
    "c8", null, null, "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3",
    "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c3", "c4",
    "c3", "c3", "c3", "c3", "c3", "c4", "c4", "c3", "c3", "c3", "c3", "c4",
    "c4", "c5", "c3", "c3", "c3", "c4", "c4", "c5", "c6", "c3", "c3", "c4",
    "c4", "c5", "c6", null, "c3", "c4", "c4", "c5", "c6", null, null, "c4",
    "c4", "c5", "c6", null, null, null, "c3", "c3", "c3", "c3", "c4", "c4",
    "c4", "c3", "c3", "c3", "c4", "c4", "c4", "c4", "c3", "c3", "c4", "c4",
    "c4", "c4", "c4", "c3", "c4", "c4", "c4", "c4", "c4", "c5", "c4", "c4",
    "c4", "c4", "c4", "c5", "c6", "c4", "c4", "c4", "c4", "c5", "c6", "c8",
    "c4", "c4", "c4", "c5", "c6", "c8", null, "c4", "c4", "c5", "c6", "c8",
    null, null, "c4", "c5", "c6", "c8", null, null, null,
  ],
} as const
