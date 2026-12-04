---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0527-model-reads-preserve-soft-deleted-visibility-while-writes-hide-deleted-rows.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e3072de35b20411643ca57250af99e350fdfd03c4add5d59adcfcd962bbc1a7d
---

# Frontend ADR-0527: Model reads preserve soft-deleted visibility while writes hide deleted rows

## Context

Detail/delete intentionally differ from list/picker visibility. The current extractor also reports line 70, "// reference a version keep serving (the backend only touches the model row).", which was absent from the initial inventory; it is part of this same soft-delete rationale and was removed with the block.

## Decision

Use success/data envelope. Detail ignores lifecycleState, so deleted models remain readable and existing version refs keep serving; lists/pickers hide them. Writes use orgModel and cannot target deleted rows. Delete is idempotent deleted:true.

## Consequences

Historical refs resolve while writes cannot resurrect deleted models.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/models.ts:1`, `mock/handlers/registry/models.ts:2`, `mock/handlers/registry/models.ts:55`, `mock/handlers/registry/models.ts:56`, `mock/handlers/registry/models.ts:57`, `mock/handlers/registry/models.ts:58`, `mock/handlers/registry/models.ts:68`, `mock/handlers/registry/models.ts:69`, `mock/handlers/registry/models.ts:70`, `mock/handlers/registry/models.ts:71`, `mock/handlers/registry/models.ts:72`

```text
// Models + versions — model registry CRUD. Split from handlers/registry.ts (#37);
// shapes mirror F:/InferenceAndTrain modules (ok() envelope = {success:true,data}).
// gh #79 — parity with the backend: getModel() does NOT filter
// lifecycleState, so a soft-deleted model still answers by id (only the
// list drops it). orgModel() hides deleted rows — right for the writes
// that must not target them, wrong for this read.
// gh #79 — soft delete. The row flips to `deleted` and drops out of the
// list and every picker; nothing is destroyed, and deployments that already
// reference a version keep serving (the backend only touches the model row).
// Idempotent like the backend: its UPDATE carries no state predicate, so a
// second delete of the same row re-answers {deleted:true}.
```
