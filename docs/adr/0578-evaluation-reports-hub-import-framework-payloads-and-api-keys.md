---
status: accepted
date: 2026-12-04
consolidates:
  - "0169"
  - "0170"
  - "0171"
  - "0172"
  - "0173"
  - "0174"
---

# Frontend ADR-0578: Evaluation reports, hub import, framework payloads, and API keys

## Context

This domain record consolidates ADR-0169 through ADR-0174. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0169 — Eval leg results and reports expose only tenant facts.** Show score and charged money without card or internal timing facts, keep leg charge nullable for run-level pricing, and leave truncated optional for older reports.
- **ADR-0170 — Single-mode eval has no winner comparison.** Omit base and comparison for single mode and render pass-rate spread instead of a winner; keep the backend-enforced nullability.
- **ADR-0171 — Eval run is a promise and a price.** Expose no machine facts and keep chargedCny as the single fee slot, null until money is actually charged.
- **ADR-0172 — Hub import returns a complete multi-part result.** Require the model, version, and detection fields the import card dereferences, and return the entire post-envelope payload.
- **ADR-0173 — Framework payloads are hand-written where no schema exists.** Keep local shapes only for framework responses that OpenAPI summarizes without a publishable schema counterpart.
- **ADR-0174 — API key wire shape preserves the one-time secret.** Use keyPrefix rather than a prefix alias and return exactly key, keyId, and keyPrefix on creation.

## Consequences

- **ADR-0169:** Reports render safely while legacy rows and run-level pricing do not acquire invented per-leg costs or truncation state. See [archived source comments](archive/source-comments/0169-eval-leg-results-and-reports-expose-only-tenant-facts.md).
- **ADR-0170:** The UI cannot imply a comparison that the run never performed. See [archived source comments](archive/source-comments/0170-single-mode-eval-has-no-winner-comparison.md).
- **ADR-0171:** Queued and running evaluations cannot appear charged, and tenant types cannot expose the execution machine. See [archived source comments](archive/source-comments/0171-eval-run-is-a-promise-and-a-price.md).
- **ADR-0172:** No sibling is dropped and the retired pin-to-storage flow is not represented as current behavior. See [archived source comments](archive/source-comments/0172-hub-import-returns-a-complete-multi-part-result.md).
- **ADR-0173:** The console can type framework reads without pretending a generated key-set contract exists. See [archived source comments](archive/source-comments/0173-framework-payloads-are-hand-written-where-no-schema-exists.md).
- **ADR-0174:** The one-time plaintext secret is not confused with the display prefix or an invented response field. See [archived source comments](archive/source-comments/0174-api-key-wire-shape-preserves-the-one-time-secret.md).

## Sources

- [ADR-0169 — Eval leg results and reports expose only tenant facts](archive/pre-consolidation/0169-eval-leg-results-and-reports-expose-only-tenant-facts.md)
- [ADR-0170 — Single-mode eval has no winner comparison](archive/pre-consolidation/0170-single-mode-eval-has-no-winner-comparison.md)
- [ADR-0171 — Eval run is a promise and a price](archive/pre-consolidation/0171-eval-run-is-a-promise-and-a-price.md)
- [ADR-0172 — Hub import returns a complete multi-part result](archive/pre-consolidation/0172-hub-import-returns-a-complete-multi-part-result.md)
- [ADR-0173 — Framework payloads are hand-written where no schema exists](archive/pre-consolidation/0173-framework-payloads-are-hand-written-where-no-schema-exists.md)
- [ADR-0174 — API key wire shape preserves the one-time secret](archive/pre-consolidation/0174-api-key-wire-shape-preserves-the-one-time-secret.md)
