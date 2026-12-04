---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0527-model-reads-preserve-soft-deleted-visibility-while-writes-hide-deleted-rows.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 046c4da7808e7e6cd05ad7b3b1c445f7aea7bd8b4e3ee18c033097b1ffc2b038
---

# Frontend ADR-0527: Model reads preserve soft-deleted visibility while writes hide deleted rows

## Context

Detail/delete intentionally differ from list/picker visibility. The current extractor also reports line 70, "// reference a version keep serving (the backend only touches the model row).", which was absent from the initial inventory; it is part of this same soft-delete rationale and was removed with the block.

## Decision

Use success/data envelope. Detail ignores lifecycleState, so deleted models remain readable and existing version refs keep serving; lists/pickers hide them. Writes use orgModel and cannot target deleted rows. Delete is idempotent deleted:true.

## Consequences

Historical refs resolve while writes cannot resurrect deleted models.

See [archived source comments](archive/source-comments/0527-model-reads-preserve-soft-deleted-visibility-while-writes-hide-deleted-rows.md).
