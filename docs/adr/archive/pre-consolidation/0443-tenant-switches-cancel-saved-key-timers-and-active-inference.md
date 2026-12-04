---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fa7b497475c714702056767842028773af2e0506fa4dc31e1ba489742f005108
---

# Frontend ADR-0443: Tenant switches cancel saved-key timers and active inference

## Context

useApiKeyField schedules transient saved-key feedback while useInferenceRunner owns an AbortController.

## Decision

Clean timers and abort active work on organization switch or unmount so one tenant’s asynchronous state cannot surface in another tenant’s session.

## Consequences

Cross-tenant key feedback and inference responses are suppressed, and listeners/controllers are released.

See [archived source comments](archive/source-comments/0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md).
