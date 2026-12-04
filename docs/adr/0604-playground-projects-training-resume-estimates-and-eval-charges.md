---
status: accepted
date: 2026-12-04
consolidates:
  - "0325"
  - "0326"
  - "0327"
  - "0328"
  - "0329"
  - "0330"
---

# Frontend ADR-0604: Playground, projects, training resume, estimates, and eval charges

## Context

This domain record consolidates ADR-0325 through ADR-0330. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0325 — Playground resets tenant state and preserves APG tab semantics.** Org changes remount the page to reset all tenant state atomically. Tabs use automatic activation with Arrow and Home/End behavior, both panels stay mounted while content mounts lazily behind enabled gates, error classification has one taxonomy owner, auto-follow reset uses a ref because the follow hook appears only after commit, and a single prioritized live region announces phase transitions rather than every token.
- **ADR-0326 — Projects are attribution labels with backend-validated delivery references.** Projects are not tenants and clients never log in. Workload projectId is optional and omitted when unattributed, detail usage reconciles drawdown and debit rather than storage, packaging references come from deployments and completed eval runs while the backend still rejects foreign or archived projects, and empty-org states retain the standard guard rather than hand-rolled variants.
- **ADR-0327 — Training resume budget and recoverability belong to the wire.** The required job.resume pair is the exact count and limit admitted by the backend and the only client-side button gate. Recoverability and resource verdicts come from backend error codes, never job.error text, and the tenant view contains job facts and the frozen spec allow-list rather than machine fields or runner bookkeeping. Count translation options use current and max so unrelated count-key analysis does not misclassify them.
- **ADR-0328 — Public legal pages keep localized facts and shared footer identity.** The page renders locale content only, with /en/privacy and /en/terms as real public routes, and reuses landing footer filing links and ICP identity instead of maintaining a second set.
- **ADR-0329 — Training estimates expose job price with honest provenance.** Keep machine selection server-side and render only provenance-supported customer claims; heuristic output remains an estimate, and measured wording is allowed only for genuinely measured or explicitly negative statements.
- **ADR-0330 — Eval charges are totals-only and partial failures remain visible.** Expose settled customer totals only and retain partially charged failed runs with id null and the amount actually paid.

## Consequences

- **ADR-0325:** Credentials and output must never cross org boundaries, every tab aria-controls target must exist, keyboard focus and selection must move together, errors must outrank transient saved notices, and streaming counters must remain silent to avoid screen-reader storms. See [archived source comments](archive/source-comments/0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md).
- **ADR-0326:** Project attribution must not become an isolation boundary, usage totals must keep the documented ledger basis, picker filtering cannot replace backend validation, and missing schema fields require narrow hand-written refinements rather than rest-spreading wire objects. See [archived source comments](archive/source-comments/0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md).
- **ADR-0327:** The console must assert no cap of its own, must render quota, non-recoverable, limit, and missing-checkpoint refusals through the taxonomy, must not expose hidden training machine data, and must preserve the wire-derived resumedFrom identity without leaking stored source-job fields. See [archived source comments](archive/source-comments/0327-training-resume-budget-and-recoverability-belong-to-the-wire.md).
- **ADR-0328:** English readers must not receive hardcoded Chinese terms, clause counts, dates, amounts, entities, and filing numbers must stay aligned across translations, and footer identity changes must be made in one shared source. See [archived source comments](archive/source-comments/0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md).
- **ADR-0329:** Locale regressions fail the dedicated copy guard, and future measured claims require an evidence-backed allowlist entry rather than a relaxed rule. See [archived source comments](archive/source-comments/0329-training-estimates-expose-job-price-with-honest-provenance.md).
- **ADR-0330:** The billing face cannot reconstruct machine economics, while customers can still see charges incurred by failed runs. See [archived source comments](archive/source-comments/0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md).

## Sources

- [ADR-0325 — Playground resets tenant state and preserves APG tab semantics](archive/pre-consolidation/0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md)
- [ADR-0326 — Projects are attribution labels with backend-validated delivery references](archive/pre-consolidation/0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md)
- [ADR-0327 — Training resume budget and recoverability belong to the wire](archive/pre-consolidation/0327-training-resume-budget-and-recoverability-belong-to-the-wire.md)
- [ADR-0328 — Public legal pages keep localized facts and shared footer identity](archive/pre-consolidation/0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md)
- [ADR-0329 — Training estimates expose job price with honest provenance](archive/pre-consolidation/0329-training-estimates-expose-job-price-with-honest-provenance.md)
- [ADR-0330 — Eval charges are totals-only and partial failures remain visible](archive/pre-consolidation/0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md)
