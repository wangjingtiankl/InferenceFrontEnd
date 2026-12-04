---
doc-type: guide
status: living
owner: src/lib/tcoCalculator.ts
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
watch-paths:
  - src/pages/Calculator.tsx
  - src/pages/landing/compare.tsx
  - src/lib/tcoCalculator.ts
  - src/lib/publicRateCard.ts
  - src/lib/publicRateCard.generated.ts
  - src/lib/report.ts
  - src/locales/en.json
  - src/locales/zh.json
trigger: changing calculator inputs, arithmetic, public price fallback, self-host claims, routing, or funnel telemetry
---

# Calculator policy

`/calculator` (English `/en/calculator`) is a public, client-side acquisition page. It shares `monthlyComparison` with the landing hook, so price, ratio, and rounding have one implementation in `src/lib/tcoCalculator.ts`.

History and retired implementation notes live in [landing-calculator-pre-governance.md](archive/landing-calculator-pre-governance.md).

## 1. Surface discipline

- The page performs no business API calls and submits no user input. Only the session probe (CTA state) and anonymous funnel beacon are allowed; neither participates in a number.
- Landing has one active entry in the compare block. Entry click and scroll handoff share one handler; return navigation uses browser history when available and a normal link otherwise.
- Compare exactly two columns: the reader's own stack and Togence. No competitor product or unit-price list.
- The two columns do not claim equal capacity: self-host is the reader's own monthly cost; Togence is the published price for the declared workload.

## 2. Inputs and outputs

| Input | Contract |
|---|---|
| `stack` | `public-api` / `cloud-self` / `own-server` / `none`; affects migration effort only |
| `workload` | `{modelSizeB, contextTokens, peakConcurrency}`; drives the published price |
| `tier` | `day` / `week` / `month` / `quarter`; comparison denominator stays monthly |
| `selfHost.machineMonthlyCny` | Non-negative reader-supplied monthly cost, empty by default |

Outputs are the declared workload and four duration prices, three migration-effort legs, and the reader's one-month self-host breakdown. All three workload axes round **up** to published rungs; exact rung sets live in code and the generated rate card, not in this document.

When the workload has no published price, show “按需报价”, remove ratio/difference claims, and keep the self-host side visible. When the reader has not filled a monthly cost, show “—”, never ¥0.

## 3. Self-host claims

- The reader supplies one number: `selfHost.machineMonthlyCny`. The console does not fetch rent, choose cards, or derive a machine shape.
- Six line items remain customer-auditable: equipment, ops labour, idle waste, driver/framework maintenance, incident response, and cold start. Their current assumptions live in `CALC_ASSUMPTIONS` and locale copy.
- Idle waste is a breakdown of equipment cost, not an additional charge. Cold start is amortized over 720 machine-hours per month.
- The comparison is pure opex; hardware amortization is excluded. Do not add a second cost source or a second self-host input.
- `calculator.ratioNote` appears only when self-host cash is at least the same workload's published monthly price. Otherwise render no reverse claim and no break-even cost. Both totals and the six-line disclosure remain visible.

## 4. Public price

- All public prices come from `src/lib/publicRateCard.generated.ts`; the backend rate-card generator is the source. A hand-kept frontend price table is forbidden.
- Published price is a floor (“起”); the authenticated console quote is the commitment. No measurement means no number.
- Price classes are opaque. Do not publish band, card count/type, provider, card-hour rate, duration multiplier, window seconds, VRAM, or measured cost.
- `calculator.resTitle`, `calculator.priceLabel`, `calculator.priceNote`, and `calculator.priceUnavailableNote` must preserve the published-price/quote boundary and the four inclusions: launch, first wake, storage, and keeping the model warm for the bought period.
- `calculator.tierLabel` is the duration, not a machine tier. `calculator.conclusionScope` and `calculator.footnote` carry the comparison scope; `calculator.sh.*` / `calculator.shDetail.*` carry the reader-auditable breakdown.
- The reader's self-host cold start (`calculator.sh.coldStart`) is not Togence's “first wake”; keep the two terms distinct.

## 5. Funnel telemetry

SPA navigation emits no document request, so the page reuses `POST /observability/client-events`:

- Active steps: `calculator_click_pricing` and `calculator_view`. `calculator_click_uses` remains in the backend vocabulary but has no active emitter.
- Payload is anonymous: no org id, message, stack, request id, or trace id. Counts are events, not UVs; do not join funnel rows to signup or top-up as visitor paths.
- Funnel budget is isolated from error reporting in both directions. Use server `received_at` for counts and `appVersion` for release comparisons.
- `VITE_MOCK=true` makes reporting a no-op; verify live beacons with `VITE_MOCK=false`.

## 6. Validation

```bash
pnpm check:public-rate-card
npx vitest run src/lib/publicRateCard.test.ts src/lib/tcoCalculator.test.ts \
  src/pages/calculator-selfhost-cost.test.ts src/pages/calculator-surface.test.ts \
  src/pages/calculator-price-fallback.test.tsx src/lib/report.test.ts \
  src/pages/landing-doc-keys.test.ts src/pages/landing-vocabulary.test.ts
pnpm check:docs
```

These guards pin generated-price shape, upward rounding, no-number fallback, the six-line arithmetic, the conditional ratio, one self-host input, no business API, route/entry behavior, public machine-word bans, and locale-key parity.
