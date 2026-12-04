---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0380-optional-project-attribution-is-omitted-when-blank.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: be5a8eb387b140aeb613cfb64388bc8ad44fee566df0b2bc11be8901164a2424
---

# Frontend ADR-0380: Optional project attribution is omitted when blank

## Context

Evaluation and training creation share an optional project attribution field.

## Decision

Include projectId only when a project is actually selected; blank form state must not be serialized as an empty attribution.

## Consequences

Jobs remain correctly unscoped by default and no invalid empty identifier reaches the backend.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/eval/EvalCreatePanel.tsx:423`

```text
/* gh #199 — optional client-project attribution on the submit */
```

### `src/pages/eval/useEvalCreate.ts:39`, `src/pages/eval/useEvalCreate.ts:40`

```text
// gh #199 — optional client-project attribution; '' = unattributed (field
// omitted from the submit body).
```

### `src/pages/training/JobForm.tsx:346`

```text
/* gh #199 — optional client-project attribution on the submit */
```

### `src/pages/training/useJobActions.ts:28`

```text
/** gh #199 — client-project attribution; undefined/'' means unattributed. */
```

### `src/pages/training/useJobForm.ts:31`, `src/pages/training/useJobForm.ts:32`

```text
// gh #199 — optional client-project attribution; '' = unattributed (field
// omitted from the submit payload).
```
