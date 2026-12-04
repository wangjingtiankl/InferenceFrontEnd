---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 73d34f494fc34c6a0e479de84d3c7d9ecd0af8b5d0dc3a292b536b0f8634b463
---

# Frontend ADR-0363: Counterfactual adoption uses raw setters and batched functional updates

## Context

A counterfactual can name another version and must survive the wizard’s normal version-reset handler. Multiple declaration fields may also update in one React batch.

## Decision

Use raw model/version setters for adoption, replace the complete arm-shaped declaration, and apply field changes through functional state updates before snapping to the new menu.

## Consequences

The new quote is not discarded by selection side effects, and batched edits do not overwrite one another.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useReservedPath.ts:62`, `src/pages/deployments/useReservedPath.ts:228`, `src/pages/deployments/useReservedPath.ts:244`

```text
/** The wizard's raw model/version setters. A counterfactual may name a
   *  different version, and the quote that comes back must survive that
   *  write — so the wizard's select handlers (which reset the version) are
   *  deliberately not used here. */
/** Apply one field to the PREVIOUS declaration and snap it onto the menu.
   *  The updater form matters: several setters may fire in one React batch
   *  (a screen setting speed, context and concurrency together), and each
   *  must build on the value the previous one left behind. */
/**
   * Adopt a counterfactual. The alternative's `params` are a COMPLETE
   * declaration: they REPLACE the whole declaration, and the quote is
   * re-solved against them by the effect above — never a client-side tweak
   * of the numbers the buyer picked. The arm of `params` is the arm the
   * other version published; the snap above re-reads it from the new menu.
   */
```
