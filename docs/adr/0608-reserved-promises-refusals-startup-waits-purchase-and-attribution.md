---
status: accepted
date: 2026-12-04
consolidates:
  - "0349"
  - "0350"
  - "0351"
  - "0352"
  - "0353"
  - "0354"
---

# Frontend ADR-0608: Reserved promises, refusals, startup waits, purchase, and attribution

## Context

This domain record consolidates ADR-0349 through ADR-0354. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0349 — Reserved deployments expose usage promises, never machines.** Keep card, count, topology, plan and served arithmetic off the customer boundary; draw only platform-published rungs, snap declarations to them, re-quote live, and display the quote echo as the purchased promise.
- **ADR-0350 — Reserved refusals are authoritative actionable bodies.** Render the platform’s verdict and detail, distinguish capacity and cold-start-budget cases, offer no counterfactual where none can help, and make adoption replace the complete declaration and re-quote.
- **ADR-0351 — Startup waits report measured windows without invented ETAs.** Use P90 only at the supported sample floor, otherwise show the observed interval, and show no samples when null; never invent a ready time, console constant or mixed-card figure.
- **ADR-0352 — Reserved purchase uses the quote handle and starts deployment once.** Send only the opaque handle plus duration, name and optional project; use the handle as the idempotency key, issue no second start request, and expose no purchase retry after a possible partial success.
- **ADR-0353 — Deployment price preview equals the four-tier purchase bill.** Show duration, all-inclusive price and availability only, and use the selected tier price as both preview and purchase bill.
- **ADR-0354 — Optional project attribution is omitted when absent.** Represent no selection as an empty value and omit projectId from the purchase body.

## Consequences

- **ADR-0349:** The console cannot offer unpriced rungs or invent a machine, and legacy rows without a promise receive a legacy marker rather than fabricated data.
- **ADR-0350:** The buyer is not told to shrink a valid declaration, wait on a budget failure, or treat a refusal as a purchasable promise.
- **ADR-0351:** Customers see evidence-backed startup expectations without a false deadline or unsupported precision.
- **ADR-0352:** Replay returns the original deployment without a second debit, while a client retry cannot create a duplicate deployment.
- **ADR-0353:** The customer sees one purchasable figure per window with no machine economics or preview/bill divergence.
- **ADR-0354:** Unattributed deployments do not send an empty or invented project identifier.

