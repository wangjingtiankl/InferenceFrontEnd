---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0105-generated-operator-gpu-band-ledger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 79cd3ddd041cc4a9d5875364ca6164301e98de82b9d9f1ec6b390d98a3ccad20
---

# Frontend ADR-0105: Generated operator GPU band ledger

## Context

GPU capability bands are now an internal operator cost ledger rather than a tenant-facing pricing unit.

## Decision

Read rates and ordering only from the generated backend artifact, preserve stable tie ordering, and test structural invariants rather than duplicating prices.

## Consequences

There is one price-table owner, operator displays stay aligned with backend rates, and retired public band pricing cannot silently return.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/gpuBands.test.ts:3`, `src/lib/gpuBands.test.ts:4`, `src/lib/gpuBands.test.ts:5`, `src/lib/gpuBands.test.ts:6`, `src/lib/gpuBands.test.ts:7`, `src/lib/gpuBands.test.ts:8`

```text
// The numbers are the platform's, not the console's: they arrive in
// `src/lib/gpuBands.generated.ts`, written by the backend's
// `scripts/gpu-band-rates.ts` from `DEFAULT_PRICING_TABLE`, and the console's
// `pnpm check:gpu-bands` fails when the committed artifact drifts from the
// platform. Pinning the rates here would be a second hand-kept price table, so
// this suite asserts the shape of the table, never its numbers.
```

### `src/lib/gpuBands.ts:1`, `src/lib/gpuBands.ts:2`, `src/lib/gpuBands.ts:3`, `src/lib/gpuBands.ts:4`, `src/lib/gpuBands.ts:5`, `src/lib/gpuBands.ts:6`, `src/lib/gpuBands.ts:7`, `src/lib/gpuBands.ts:8`, `src/lib/gpuBands.ts:9`, `src/lib/gpuBands.ts:10`, `src/lib/gpuBands.ts:11`, `src/lib/gpuBands.ts:13`, `src/lib/gpuBands.ts:14`, `src/lib/gpuBands.ts:15`, `src/lib/gpuBands.ts:16`, `src/lib/gpuBands.ts:17`, `src/lib/gpuBands.ts:20`, `src/lib/gpuBands.ts:23`, `src/lib/gpuBands.ts:33`

```text
// GPU capability bands — the ADR-0036 rate card, demoted by ADR-0041 to the
// **internal cost ledger**. NOT a customer-facing unit: a tenant's price is the
// quote for their own declaration (ADR-0052 — `POST /deployments/reserved/quote`),
// and the published band × duration table is retired, so no customer-facing
// surface reads a band figure. The one display is the operator card-hour ledger
// on the Billing page, gated on the operator roster read
// (`GET /deployments/metered-eligibility`).
// React-free leaf (same contract as @/lib/states): the operator pricing surface
// reads every band figure from here. There is no deploy picker left — the wizard
// is reserved-only since 2026-10-20 — and the console has no GPU catalog client
// (`GET /gpu/catalog` has no console consumer).
// The rates and the order are NOT hand-kept here: the platform owns them
// (`DEFAULT_PRICING_TABLE`), the backend's `scripts/gpu-band-rates.ts` renders
// them into `src/lib/gpuBands.generated.ts`, and the console's
// `pnpm check:gpu-bands` fails when the committed artifact drifts. One price
// table, one owner.
/** One published capability band. The band is a commitment, not a SKU. */
/**
 * Cheapest → most expensive. The order is DERIVED by the generator (a stable
 * sort of the platform's band rates, cheapest first), so the two 18-CNY bands
 * keep the platform's declaration order: 96G 与 80G 同费率（owner 裁定
 * 2026-10-16 / 后端 gh #220）—— 拆成独立档是为了让 96 GB 卡有自己的下限，
 * 不是为了改价。96G 是容量档；80G-H 是 HBM 品质档，同样 80 GB 却绝不能被
 * 一张匿名卡当成 80G-H 命中。
 */
/** The five published bands and their rates in CNY per card-hour
 *  (1 card-hour = 1 GPU-hour) — ADR-0036 decision 2. */
```
