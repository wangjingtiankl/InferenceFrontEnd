---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0221-route-error-boundary-preserves-chrome-correlation-and-recovery.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d012e83b5a6119c063f8b44be7253d71e3d22e050d9783e890e76d6eb365ec7f
---

# Frontend ADR-0221: Route error boundary preserves chrome, correlation, and recovery

## Context

A route render crash must be contained without hiding the console or losing diagnostic context.

## Decision

Keep the fallback in a function component for hooks, surface request ids, emit a fire-and-forget dogfood beacon, and key the boundary by pathname while preserving same-path search state.

## Consequences

Failures are reportable, navigation can recover a wedged route, and Retry handles same-path failures.

See [archived source comments](archive/source-comments/0221-route-error-boundary-preserves-chrome-correlation-and-recovery.md).
