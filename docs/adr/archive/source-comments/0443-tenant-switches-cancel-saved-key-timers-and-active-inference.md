---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 96f9ef625fb4768faf35645c02b0e0c4840b68fc5bcbe14f1eb851c85faaeacd
---

# Frontend ADR-0443: Tenant switches cancel saved-key timers and active inference

## Context

useApiKeyField schedules transient saved-key feedback while useInferenceRunner owns an AbortController.

## Decision

Clean timers and abort active work on organization switch or unmount so one tenant’s asynchronous state cannot surface in another tenant’s session.

## Consequences

Cross-tenant key feedback and inference responses are suppressed, and listeners/controllers are released.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/useApiKeyField.ts:21`, `src/pages/playground/useApiKeyField.ts:22`

```text
// cleanup timers on unmount — key-remount on org switch must not leak the
// saved-pill timeout into the next tenant context.
```

### `src/pages/playground/useInferenceRunner.ts:70`, `src/pages/playground/useInferenceRunner.ts:71`

```text
// cleanup timers on unmount — abort too, since key-remount on org switch
// must cancel any in-flight SSE stream from the previous tenant context.
```
