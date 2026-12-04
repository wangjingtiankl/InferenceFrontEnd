---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0192-eval-reads-preserve-multi-part-and-charge-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 41182208ee823816e3edc3aa6520056d2bd1a2d1daeff407ca2bd80420567074
---

# Frontend ADR-0192: Eval reads preserve multi-part and charge semantics

## Context

The eval resource returns run detail whole and handles settled legs and exports.

## Decision

Keep run, report, and settledLegs together; interpret settledLegs null as run-level pricing and an empty array as no drawn leg; export raw text and surface conflict responses.

## Consequences

The detail page cannot lose report siblings or mistake no leg charges for missing run-level pricing.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/evals.ts:4`, `src/lib/resources/evals.ts:5`, `src/lib/resources/evals.ts:6`, `src/lib/resources/evals.ts:10`, `src/lib/resources/evals.ts:11`, `src/lib/resources/evals.ts:12`, `src/lib/resources/evals.ts:45`

```text
// GET /eval/runs/:id → { run, report, settledLegs } — the multi-part payload IS
// RunResponse, returned whole (the report and the settled legs are part of the
// contract).
// `settledLegs` is NULL when the run's price was not leg-level (a run that
// bought a resolution tier is charged once, for the run); an empty array means
// no leg had drawn yet.
/**
 * GET /eval/runs/:runId/export → text/markdown attachment (issue 14 item 4).
 * apiFetch returns the raw text for non-JSON content; the page turns it into
 * a Blob download. Backend refuses non-completed runs with 409.
 */
```
