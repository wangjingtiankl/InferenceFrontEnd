---
status: accepted
date: 2026-12-04
consolidates:
  - "0361"
  - "0362"
  - "0363"
  - "0364"
  - "0365"
  - "0366"
---

# Frontend ADR-0610: Deployment counts, org scoping, counterfactuals, and quote freshness

## Context

This domain record consolidates ADR-0361 through ADR-0366. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0361 — Deployment counts use org-wide probes with page fallback.** Read header count from list total, read per-state counts from limit-one probes, fall back to visible rows until probes arrive or the list fails, and keep probe keys under the list prefix in the shared probe hook.
- **ADR-0362 — Org scoping is injected by query hooks.** Do not accept or forward a page-owned orgId through the reserved hook.
- **ADR-0363 — Counterfactual adoption uses raw setters and batched functional updates.** Use raw model/version setters for adoption, replace the complete arm-shaped declaration, and apply field changes through functional state updates before snapping to the new menu.
- **ADR-0364 — A quote is a single expiring mutation.** Model quoting as a mutation rather than a query cache entry.
- **ADR-0365 — Unavailable quote tiers fall back to an offered window.** Keep the selection only when offered; otherwise choose the first available tier.
- **ADR-0366 — Only the quote for the current declaration remains buyable.** Expose quote data only when its priced declaration matches the current model, version, arm and usage values.

## Consequences

- **ADR-0361:** Off-page deployments remain counted without a first-frame zero flash, and one invalidation refreshes both list and probes. See [archived source comments](archive/source-comments/0361-deployment-counts-use-org-wide-probes-with-page-fallback.md).
- **ADR-0362:** The page cannot shadow the store’s active org or hand-write organization query state. See [archived source comments](archive/source-comments/0362-org-scoping-is-injected-by-query-hooks.md).
- **ADR-0363:** The new quote is not discarded by selection side effects, and batched edits do not overwrite one another. See [archived source comments](archive/source-comments/0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md).
- **ADR-0364:** Quote state has one explicit lifecycle and cannot be mistaken for indefinitely reusable server data. See [archived source comments](archive/source-comments/0364-a-quote-is-a-single-expiring-mutation.md).
- **ADR-0365:** The purchase step cannot retain a duration the current quote cannot sell. See [archived source comments](archive/source-comments/0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md).
- **ADR-0366:** A late or obsolete quote handle cannot be purchased for a different promise. See [archived source comments](archive/source-comments/0366-only-the-quote-for-the-current-declaration-remains-buyable.md).

## Sources

- [ADR-0361 — Deployment counts use org-wide probes with page fallback](archive/pre-consolidation/0361-deployment-counts-use-org-wide-probes-with-page-fallback.md)
- [ADR-0362 — Org scoping is injected by query hooks](archive/pre-consolidation/0362-org-scoping-is-injected-by-query-hooks.md)
- [ADR-0363 — Counterfactual adoption uses raw setters and batched functional updates](archive/pre-consolidation/0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md)
- [ADR-0364 — A quote is a single expiring mutation](archive/pre-consolidation/0364-a-quote-is-a-single-expiring-mutation.md)
- [ADR-0365 — Unavailable quote tiers fall back to an offered window](archive/pre-consolidation/0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md)
- [ADR-0366 — Only the quote for the current declaration remains buyable](archive/pre-consolidation/0366-only-the-quote-for-the-current-declaration-remains-buyable.md)
