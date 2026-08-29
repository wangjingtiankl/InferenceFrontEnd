# 08 — Remaining surfaces: GpuCatalog + ApiKeys + Billing + Observability

**What to build:** Remaining routes close the “nothing left out” gap — catalog, keys, billing, and observability all read as the same paper blueprint instrument.

**Blocked by:** 02 — Blueprint primitives library

**Status:** ready-for-agent

- [ ] `/gpu` renders raw payload in a light terminal cell preserving dark `JsonViewer` fallback; `/keys` shows `sk-*` mono rows at `/keys` route
- [ ] `/billing` daily rollups and pricing tiers render as hover rows; `/observability` health 30s probe, `TimeSeriesChart` and `StatusDistributionChart` each sit in `p-0` cells with mono axes
- [ ] No route retains legacy card chrome outside the grid; all tables are edge-to-edge
