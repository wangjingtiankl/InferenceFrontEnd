---
status: accepted
date: 2026-12-04
consolidates:
  - "0187"
  - "0188"
  - "0189"
  - "0190"
  - "0191"
  - "0192"
---

# Frontend ADR-0581: Billing snapshots, generated types, totals, deployments, and eval reads

## Context

This domain record consolidates ADR-0187 through ADR-0192. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0187 — Billing exposes money and consistent snapshots.** Read settled money rather than card-seconds, tolerate the documented estimate wrapper, keep balance ownership in contracts, replay cursor plus snapshotTime for inference pages, price only the training job, and enforce server-owned top-up bounds.
- **ADR-0188 — Contract settlement keeps balance and grant facts separate.** Accept a null paid row before first credit, keep grantCents beside it as a separate ledger, ignore retired debt fields, nest ledger keys under balance, and use the server-derived checkout amount with a safe cashier target.
- **ADR-0189 — Generated types remain the default source.** Use generated OpenAPI types wherever schemas exist and document only the narrow places where the console must refine or constrain them.
- **ADR-0190 — List totals are filtered org counts, not page caps.** Treat total as the full count honoring the current org and filters, independent of the requested limit.
- **ADR-0191 — Deployment lifecycle keeps reserved and metered boundaries explicit.** Use distinct state-count keys, key reserved menus by model version, gate operator-only billing surfaces on metered eligibility, retain durable failure facts, avoid a second start after reserved purchase, and state rather than compute server-owned refund rules.
- **ADR-0192 — Eval reads preserve multi-part and charge semantics.** Keep run, report, and settledLegs together; interpret settledLegs null as run-level pricing and an empty array as no drawn leg; export raw text and surface conflict responses.

## Consequences

- **ADR-0187:** Tenant billing cannot expose machine economics or mix pages from different snapshots, and the wallet has one funding path. See [archived source comments](archive/source-comments/0187-billing-exposes-money-and-consistent-snapshots.md).
- **ADR-0188:** A valid pre-credit state does not become a 404, grants are not added into paid balance, and the UI cannot invent debt, expiry, or payment amounts. See [archived source comments](archive/source-comments/0188-contract-settlement-keeps-balance-and-grant-facts-separate.md).
- **ADR-0189:** Backend schema changes flow into the console without maintaining a second unchecked contract. See [archived source comments](archive/source-comments/0189-generated-types-remain-the-default-source.md).
- **ADR-0190:** Pages can display the real result count without interpreting the page size as the total. See [archived source comments](archive/source-comments/0190-list-totals-are-filtered-org-counts-not-page-caps.md).
- **ADR-0191:** Cache entries cannot collide, tenants cannot see unavailable operator actions, and reserved purchase remains a single bring-up request. See [archived source comments](archive/source-comments/0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md).
- **ADR-0192:** The detail page cannot lose report siblings or mistake no leg charges for missing run-level pricing. See [archived source comments](archive/source-comments/0192-eval-reads-preserve-multi-part-and-charge-semantics.md).

## Sources

- [ADR-0187 — Billing exposes money and consistent snapshots](archive/pre-consolidation/0187-billing-exposes-money-and-consistent-snapshots.md)
- [ADR-0188 — Contract settlement keeps balance and grant facts separate](archive/pre-consolidation/0188-contract-settlement-keeps-balance-and-grant-facts-separate.md)
- [ADR-0189 — Generated types remain the default source](archive/pre-consolidation/0189-generated-types-remain-the-default-source.md)
- [ADR-0190 — List totals are filtered org counts, not page caps](archive/pre-consolidation/0190-list-totals-are-filtered-org-counts-not-page-caps.md)
- [ADR-0191 — Deployment lifecycle keeps reserved and metered boundaries explicit](archive/pre-consolidation/0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md)
- [ADR-0192 — Eval reads preserve multi-part and charge semantics](archive/pre-consolidation/0192-eval-reads-preserve-multi-part-and-charge-semantics.md)
