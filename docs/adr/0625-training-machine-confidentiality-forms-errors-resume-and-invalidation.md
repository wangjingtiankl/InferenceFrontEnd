---
status: accepted
date: 2026-12-04
consolidates:
  - "0451"
  - "0452"
  - "0453"
  - "0454"
  - "0455"
  - "0456"
---

# Frontend ADR-0625: Training machine confidentiality, forms, errors, resume, and invalidation

## Context

This domain record consolidates ADR-0451 through ADR-0456. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0451 — Training submission and summaries never name machine type or count.** Name the job through base model, version, dataset, method, and optional project only. Keep GPU type/count out of submit bodies and public-facing summaries.
- **ADR-0452 — Training form and mutation state have separate owners.** Keep form state updates and mutation call-shape construction separate; do not let mutation helpers implicitly reset the wizard.
- **ADR-0453 — Training errors are isolated per surface.** Keep each failure in its own slot. Form validation/state errors and job-action errors must not clear or overwrite one another.
- **ADR-0454 — Training failures are classified from raw backend fields.** Classify using raw error code and metadata only; never infer categories from localized or rendered strings.
- **ADR-0455 — Training resume verdicts have distinct meanings.** Map NON_RECOVERABLE_FAILURE to OOM, RESUME_LIMIT_EXCEEDED to spent resume budget, CHECKPOINT_NOT_FOUND to no saved checkpoint, and QUOTA_EXCEEDED to the concurrency ceiling rather than OOM.
- **ADR-0456 — Training mutations invalidate the full domain-prefix query family.** Invalidate training-domain query prefixes broadly enough to cover filtered lists, dashboard summaries, detail, and observability, not only the currently visible list.

## Consequences

- **ADR-0451:** Training remains compliant with the no-machine-details contract across form, API, and list surfaces.
- **ADR-0452:** Retries and server responses cannot erase valid user selections.
- **ADR-0453:** A failed secondary action leaves the primary form error visible, and users can fix each issue independently.
- **ADR-0454:** Error taxonomy remains stable across languages and UI copy changes.
- **ADR-0455:** Users receive the correct recovery action and quota failures are not misdiagnosed as memory failures.
- **ADR-0456:** Successful actions cannot leave stale derived views elsewhere in the application.

