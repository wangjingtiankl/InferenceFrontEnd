// GENERATED FILE — do not edit by hand.
//
// The platform's public rate card (ADR-0052 §公开面): the published
// price for a declared workload, with the machine left out of the wire.
//
// Regenerate (in the backend repo): pnpm exec tsx scripts/public-rate-card.ts
// Verify     (in the console repo): pnpm check:public-rate-card

export const PUBLIC_RATE_CARD = {
  publishedAt: "2026-10-28",
  priceProvenance: "derived",
  sizeLadder: [0.5, 1, 3, 7, 13, 30, 40],
  contextLadder: [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144],
  concurrencyLadder: [1, 2, 4, 8, 16, 32, 64],
  durations: ["day", "week", "month", "quarter"],
  classes: {
    c1: { day: 11232, week: 61153, month: 243361, quarter: 645840 },
    c2: { day: 22464, week: 122305, month: 486721, quarter: 1291680 },
    c3: { day: 44928, week: 244609, month: 973441, quarter: 2583360 },
  },
  points: [
    "c1", "c1", "c1", "c1", null, null, null, "c1", "c1", "c1", "c1", null,
    null, null, "c1", "c1", "c1", "c1", null, null, null, "c1", "c1", "c1",
    "c1", null, null, null, "c1", "c1", "c1", "c1", null, null, null, "c1",
    "c1", "c1", "c1", null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, "c1", "c1", "c1", "c1", null, null, null, "c1", "c1",
    "c1", "c1", null, null, null, "c1", "c1", "c1", "c1", null, null, null,
    "c1", "c1", "c1", "c1", null, null, null, "c1", "c1", "c1", "c1", null,
    null, null, "c1", "c1", "c1", "c1", null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, "c1", "c1", "c1", "c1", null, null,
    null, "c1", "c1", "c1", "c1", null, null, null, "c1", "c1", "c1", "c1",
    null, null, null, "c1", "c1", "c1", "c1", null, null, null, "c1", "c1",
    "c1", "c1", null, null, null, "c1", "c1", "c1", "c1", null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    "c2", "c2", "c2", "c2", null, null, null, "c2", "c2", "c2", "c2", null,
    null, null, "c2", "c2", "c2", "c2", null, null, null, "c2", "c2", "c2",
    "c2", null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, "c3", "c3", "c3", "c3", null, null, null, "c3", "c3",
    "c3", "c3", null, null, null, "c3", "c3", "c3", "c3", null, null, null,
    "c3", "c3", "c3", "c3", null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, "c3", "c3", "c3", null, null, null,
    null, "c3", "c3", null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null,
  ],
} as const
