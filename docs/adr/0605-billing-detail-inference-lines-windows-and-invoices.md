---
status: accepted
date: 2026-12-04
consolidates:
  - "0331"
  - "0332"
  - "0333"
  - "0334"
  - "0335"
  - "0336"
---

# Frontend ADR-0605: Billing detail, inference lines, windows, and invoices

## Context

This domain record consolidates ADR-0331 through ADR-0336. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0331 — Collapsed billing detail stays mounted so its queries run.** Collapse these surfaces by default without unmounting their query-owning content.
- **ADR-0332 — Inference lines use one identity-guarded keyset walk.** Keep one shared keyset-walk owner, include org, filters and date window in walk identity, store cursor and snapshot together, and drop responses for obsolete walks.
- **ADR-0333 — Partial deployment windows understate inference line sums.** Mark such windows partial and treat their line sum as an understatement of the aggregate for that span.
- **ADR-0334 — Purchased-window inference usage has no per-unit charge.** Render null per-unit cost as covered by the purchased window.
- **ADR-0335 — Stable empty constants preserve memoized derivations.** Use module-level empty-array constants for absent query data.
- **ADR-0336 — Invoice v1 uses manual Alipay order lookup.** Accept out_trade_no as the v1 lookup credential, let operators backfill amount and invoice number, and display whichever of out_trade_no or orderId the wire provides.

## Consequences

- **ADR-0331:** The compact summary remains useful while data loading and reconciliation continue unchanged. See [archived source comments](archive/source-comments/0331-collapsed-billing-detail-stays-mounted-so-its-queries-run.md).
- **ADR-0332:** Page one and load-more remain one consistent upper-bounded walk, and late responses cannot overwrite the current table or cursor. See [archived source comments](archive/source-comments/0332-inference-lines-use-one-identity-guarded-keyset-walk.md).
- **ADR-0333:** The UI must not present a partial line sum as a complete usage total. See [archived source comments](archive/source-comments/0333-partial-deployment-windows-understate-inference-line-sums.md).
- **ADR-0334:** Customers do not mistake prepaid coverage for a data error or a zero-priced unit. See [archived source comments](archive/source-comments/0334-purchased-window-inference-usage-has-no-per-unit-charge.md).
- **ADR-0335:** Memoized line, model/version and probe-count derivations retain stable inputs and avoid render churn. See [archived source comments](archive/source-comments/0335-stable-empty-constants-preserve-memoized-derivations.md).
- **ADR-0336:** The console does not invent transaction history, and unavailable operator-filled values remain visibly absent. See [archived source comments](archive/source-comments/0336-invoice-v1-uses-manual-alipay-order-lookup.md).

## Sources

- [ADR-0331 — Collapsed billing detail stays mounted so its queries run](archive/pre-consolidation/0331-collapsed-billing-detail-stays-mounted-so-its-queries-run.md)
- [ADR-0332 — Inference lines use one identity-guarded keyset walk](archive/pre-consolidation/0332-inference-lines-use-one-identity-guarded-keyset-walk.md)
- [ADR-0333 — Partial deployment windows understate inference line sums](archive/pre-consolidation/0333-partial-deployment-windows-understate-inference-line-sums.md)
- [ADR-0334 — Purchased-window inference usage has no per-unit charge](archive/pre-consolidation/0334-purchased-window-inference-usage-has-no-per-unit-charge.md)
- [ADR-0335 — Stable empty constants preserve memoized derivations](archive/pre-consolidation/0335-stable-empty-constants-preserve-memoized-derivations.md)
- [ADR-0336 — Invoice v1 uses manual Alipay order lookup](archive/pre-consolidation/0336-invoice-v1-uses-manual-alipay-order-lookup.md)
