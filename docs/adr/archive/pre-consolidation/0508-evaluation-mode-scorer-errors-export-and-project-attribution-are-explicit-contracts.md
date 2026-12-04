---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0508-evaluation-mode-scorer-errors-export-and-project-attribution-are-explicit-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b5533b1f87f3e4fb0356ea7da63b8d2d7de673598cce42407fa0829a311c7a33
---

# Frontend ADR-0508: Evaluation mode, scorer errors, export, and project attribution are explicit contracts

## Context

Creation supports single/paired modes, scorer validation and markdown export.

## Decision

Single has no base or winner; paired is default and requires a different base over the same examples. Registered bad scorer fields are invalid argument; unregistered types are unsupported scorer. Export refuses non-completed with 409; project attribution is 404/409.

## Consequences

Forms/exports do not invent comparisons and failures map to backend categories.

See [archived source comments](archive/source-comments/0508-evaluation-mode-scorer-errors-export-and-project-attribution-are-explicit-contracts.md).
