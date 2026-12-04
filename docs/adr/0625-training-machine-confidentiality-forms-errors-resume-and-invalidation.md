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

This domain record consolidates ADR-0451 through ADR-0456. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0451 — Training submission and summaries never name machine type or count.** Name the job through base model, version, dataset, method, and optional project only. Keep GPU type/count out of submit bodies and public-facing summaries.
- **ADR-0452 — Training form and mutation state have separate owners.** Keep form state updates and mutation call-shape construction separate; do not let mutation helpers implicitly reset the wizard.
- **ADR-0453 — Training errors are isolated per surface.** Keep each failure in its own slot. Form validation/state errors and job-action errors must not clear or overwrite one another.
- **ADR-0454 — Training failures are classified from raw backend fields.** Classify using raw error code and metadata only; never infer categories from localized or rendered strings.
- **ADR-0455 — Training resume verdicts have distinct meanings.** Map NON_RECOVERABLE_FAILURE to OOM, RESUME_LIMIT_EXCEEDED to spent resume budget, CHECKPOINT_NOT_FOUND to no saved checkpoint, and QUOTA_EXCEEDED to the concurrency ceiling rather than OOM.
- **ADR-0456 — Training mutations invalidate the full domain-prefix query family.** Invalidate training-domain query prefixes broadly enough to cover filtered lists, dashboard summaries, detail, and observability, not only the currently visible list.

## Consequences

- **ADR-0451:** Training remains compliant with the no-machine-details contract across form, API, and list surfaces. See [archived source comments](archive/source-comments/0451-training-submission-and-summaries-never-name-machine-type-or-count.md).
- **ADR-0452:** Retries and server responses cannot erase valid user selections. See [archived source comments](archive/source-comments/0452-training-form-and-mutation-state-have-separate-owners.md).
- **ADR-0453:** A failed secondary action leaves the primary form error visible, and users can fix each issue independently. See [archived source comments](archive/source-comments/0453-training-errors-are-isolated-per-surface.md).
- **ADR-0454:** Error taxonomy remains stable across languages and UI copy changes. See [archived source comments](archive/source-comments/0454-training-failures-are-classified-from-raw-backend-fields.md).
- **ADR-0455:** Users receive the correct recovery action and quota failures are not misdiagnosed as memory failures. See [archived source comments](archive/source-comments/0455-training-resume-verdicts-have-distinct-meanings.md).
- **ADR-0456:** Successful actions cannot leave stale derived views elsewhere in the application. See [archived source comments](archive/source-comments/0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md).

## Sources

- [ADR-0451 — Training submission and summaries never name machine type or count](archive/pre-consolidation/0451-training-submission-and-summaries-never-name-machine-type-or-count.md)
- [ADR-0452 — Training form and mutation state have separate owners](archive/pre-consolidation/0452-training-form-and-mutation-state-have-separate-owners.md)
- [ADR-0453 — Training errors are isolated per surface](archive/pre-consolidation/0453-training-errors-are-isolated-per-surface.md)
- [ADR-0454 — Training failures are classified from raw backend fields](archive/pre-consolidation/0454-training-failures-are-classified-from-raw-backend-fields.md)
- [ADR-0455 — Training resume verdicts have distinct meanings](archive/pre-consolidation/0455-training-resume-verdicts-have-distinct-meanings.md)
- [ADR-0456 — Training mutations invalidate the full domain-prefix query family](archive/pre-consolidation/0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md)
