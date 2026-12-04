---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 13652f2c81f0000b94f990897677b9a32c8581ec5b1ece8ac240b1d90d4a3734
---

# Frontend ADR-0363: Counterfactual adoption uses raw setters and batched functional updates

## Context

A counterfactual can name another version and must survive the wizard’s normal version-reset handler. Multiple declaration fields may also update in one React batch.

## Decision

Use raw model/version setters for adoption, replace the complete arm-shaped declaration, and apply field changes through functional state updates before snapping to the new menu.

## Consequences

The new quote is not discarded by selection side effects, and batched edits do not overwrite one another.

See [archived source comments](archive/source-comments/0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md).
