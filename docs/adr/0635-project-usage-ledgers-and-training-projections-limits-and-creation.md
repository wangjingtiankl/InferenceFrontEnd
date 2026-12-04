---
status: accepted
date: 2026-12-04
consolidates:
  - "0511"
  - "0512"
  - "0513"
  - "0514"
  - "0515"
  - "0516"
---

# Frontend ADR-0635: Project usage ledgers and training projections, limits, and creation

## Context

This domain record consolidates ADR-0511 through ADR-0516. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0511 — Project usage is a lazily materialized, idempotent settlement-ledger rollup.** Foreign is 404 and archived refuses new attribution/packaging with 409 but remains readable. One active-project gate stamps workloads. Debits mint once with deterministic keys; only terminal workloads mint so accruing work is not under-frozen. Four meters foot to lines, labels re-resolve, deleted entities fall back to ids.
- **ADR-0512 — Project charge-line refs and white-label exports preserve tenant boundaries.** Mock ref keys resolve more often than production hashed keys, but footing/labels/categories are exact; this is bounded cosmetic divergence. White-label markdown omits orgId/platform internals, refs must share the project, and versions carry no attribution.
- **ADR-0513 — Training tenant projections are explicit allow-lists with derived resume budget.** The tenant declares the job and platform the machine. Job/spec views are allow-lists: oom, progressStep, stateChangedAt, framework and maxSteps stay internal; absent outputTarget is omitted. resumeCount becomes derived count/limit/resumedFrom using the resume route’s cap. No eviction path exists, so resumedFrom is null.
- **ADR-0514 — Training machine selection is an internal mock approximation.** Base footprint picks class and fewest-card count. Mock uses 2 bytes/param for bf16 LoRA or 0.5 for QLoRA plus 8 GB activation, and never publishes it.
- **ADR-0515 — Training creation enforces method, base, project, and upstream constraints.** Only lora/qlora; base <=16e9 params with detection, parameterCount in billions; project gate is 404/409. Unstaged hub bases train directly without pin; only backend reports unreachable upstream. Body card fields are ignored.
- **ADR-0516 — Training limits report platform concurrency and active jobs only.** Return one TRAINING_CONCURRENCY_LIMIT and count active-state jobs using the mapper set.

## Consequences

- **ADR-0511:** Usage has production ledger shape without double billing and exports survive source deletion. See [archived source comments](archive/source-comments/0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md).
- **ADR-0512:** Clients get readable documents without foreign data; easier mock refs are not a production guarantee. See [archived source comments](archive/source-comments/0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md).
- **ADR-0513:** New row fields cannot leak and UI/server share resume budget without fabricated lineage. See [archived source comments](archive/source-comments/0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md).
- **ADR-0514:** Metering is deterministic without a tenant sizing contract. See [archived source comments](archive/source-comments/0514-training-machine-selection-is-an-internal-mock-approximation.md).
- **ADR-0515:** Unsupported jobs are refused and hub training follows the no-pin production flow. See [archived source comments](archive/source-comments/0515-training-creation-enforces-method-base-project-and-upstream-constraints.md).
- **ADR-0516:** The UI reads one ceiling and no retired entitlements. See [archived source comments](archive/source-comments/0516-training-limits-report-platform-concurrency-and-active-jobs-only.md).

## Sources

- [ADR-0511 — Project usage is a lazily materialized, idempotent settlement-ledger rollup](archive/pre-consolidation/0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md)
- [ADR-0512 — Project charge-line refs and white-label exports preserve tenant boundaries](archive/pre-consolidation/0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md)
- [ADR-0513 — Training tenant projections are explicit allow-lists with derived resume budget](archive/pre-consolidation/0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md)
- [ADR-0514 — Training machine selection is an internal mock approximation](archive/pre-consolidation/0514-training-machine-selection-is-an-internal-mock-approximation.md)
- [ADR-0515 — Training creation enforces method, base, project, and upstream constraints](archive/pre-consolidation/0515-training-creation-enforces-method-base-project-and-upstream-constraints.md)
- [ADR-0516 — Training limits report platform concurrency and active jobs only](archive/pre-consolidation/0516-training-limits-report-platform-concurrency-and-active-jobs-only.md)
