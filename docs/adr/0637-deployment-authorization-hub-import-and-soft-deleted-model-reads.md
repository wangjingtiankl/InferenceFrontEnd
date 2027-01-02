---
status: accepted
date: 2026-12-04
consolidates:
  - "0523"
  - "0524"
  - "0525"
  - "0526"
  - "0527"
  - "0528"
---

# Frontend ADR-0637: Deployment authorization, hub import, and soft-deleted model reads

## Context

This domain record consolidates ADR-0523 through ADR-0528. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0523 — Deployment list validation, metered eligibility, and create authorization match the backend.** Unknown state is 400, not empty. Eligibility is a user-level roster flag and requires auth. Metered create refuses non-operators with deployment-lifecycle.OPERATOR_ONLY.
- **ADR-0524 — Deployment creation accepts the wizard shape while preserving billing and event contracts.** Accept full plan or flattened gpuType/gpuCount and use shared project gate. Metered rows are metered, unpinned, unreserved and promise-free. Creation emits the model/version-derived created event.
- **ADR-0525 — Reserved route ordering and durable deployment failure facts are intentional.** Static reserved routes precede parameterized routes. Failure facts live separately and survive deletion; timeline combines state/events. DELETE transitions failed, snapshots before clean-state overwrite, preserves original failedAt, then appends deleted event.
- **ADR-0526 — Hub import accepts ModelScope identifiers and simulates pending metadata verification.** Accept full ModelScope URL or namespace/name id. Fixed delay replaces hash verification for deterministic pending UI.
- **ADR-0527 — Model reads preserve soft-deleted visibility while writes hide deleted rows.** Use success/data envelope. Detail ignores lifecycleState, so deleted models remain readable and existing version refs keep serving; lists/pickers hide them. Writes use orgModel and cannot target deleted rows. Delete is idempotent deleted:true.
- **ADR-0528 — List-versions is a frontend-only mock surface with soft-delete read parity.** Mock fills the gap. Listing follows getModel and includes versions of deleted models; POST uses orgModel so writes cannot resurrect the parent.

## Consequences

- **ADR-0523:** Tenants do not see impossible submits and direct calls cannot bypass roster gating.
- **ADR-0524:** Wizard works without changing row defaults and timeline payload matches production.
- **ADR-0525:** Reserved paths are not shadowed and deletion leaves accurate ordered history.
- **ADR-0526:** Import is testable without network work and does not pretend to pin weights.
- **ADR-0527:** Historical refs resolve while writes cannot resurrect deleted models.
- **ADR-0528:** Detail works in mock without an illegal write path.

