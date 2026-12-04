---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0378-evaluation-deep-links-only-advance-wizard-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 11d11ebca37b3a9983252abf861705469c0d64a25baef4aef19fbb488339ccc9
---

# Frontend ADR-0378: Evaluation deep links only advance wizard state

## Context

useEvalCreate synchronizes a URL step with the local evaluation wizard.

## Decision

Apply a deep-linked step only as a forward transition; never let an older URL value move the form backward and erase entered data.

## Consequences

Back/forward navigation and stale links cannot silently reset later steps.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/eval/useEvalCreate.ts:77`

```text
// 深链预选同步步进 — 只向前挪，不抢用户已走到的更后面步骤
```
