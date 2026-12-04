---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0190-list-totals-are-filtered-org-counts-not-page-caps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9dca0db27b4368a20bd65ce5caf833301117843a2fafdb93cd97a69a44566e7a
---

# Frontend ADR-0190: List totals are filtered org counts, not page caps

## Context

Dataset, deployment, eval, model, and training list resources share the same total rule.

## Decision

Treat total as the full count honoring the current org and filters, independent of the requested limit.

## Consequences

Pages can display the real result count without interpreting the page size as the total.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/datasets.ts:2`, `src/lib/resources/datasets.ts:3`

```text
// Post-envelope wire shapes: list → { datasets; total } (total = full
// org-scoped count, NOT capped by limit); create → { dataset }.
```

### `src/lib/resources/deployments.ts:2`, `src/lib/resources/deployments.ts:3`

```text
// Post-envelope wire shapes: list → { deployments; total } (total = full
// org-scoped count, NOT capped by limit); detail/mutations → { deployment };
```

### `src/lib/resources/evals.ts:2`, `src/lib/resources/evals.ts:3`

```text
// Post-envelope wire shapes: list → { runs; total } (total = full org-scoped
// count, NOT capped by limit); POST create → { run };
```

### `src/lib/resources/models.ts:2`, `src/lib/resources/models.ts:3`, `src/lib/resources/models.ts:4`

```text
// Post-envelope wire shapes: GET /models → { models: Model[]; total }
// (total = full org-scoped count honoring the same filters, NOT capped by
// limit); GET/PATCH /models/:id → { model }; versions → { versions } / { version }.
```

### `src/lib/resources/training.ts:2`, `src/lib/resources/training.ts:3`

```text
// Post-envelope wire shapes: list → { jobs; total } (total = filtered org
// count, NOT capped by limit); detail → { job } (the progress face is
```
