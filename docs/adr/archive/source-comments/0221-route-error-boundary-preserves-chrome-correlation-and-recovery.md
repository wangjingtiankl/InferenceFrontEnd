---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0221-route-error-boundary-preserves-chrome-correlation-and-recovery.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bf175171c28799e0baa297743a8d97a697077a27f1e8838fb5db2d0a93ded84b
---

# Frontend ADR-0221: Route error boundary preserves chrome, correlation, and recovery

## Context

A route render crash must be contained without hiding the console or losing diagnostic context.

## Decision

Keep the fallback in a function component for hooks, surface request ids, emit a fire-and-forget dogfood beacon, and key the boundary by pathname while preserving same-path search state.

## Consequences

Failures are reportable, navigation can recover a wedged route, and Retry handles same-path failures.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ErrorBoundary.tsx:10`, `src/components/ErrorBoundary.tsx:11`, `src/components/ErrorBoundary.tsx:15`, `src/components/ErrorBoundary.tsx:16`, `src/components/ErrorBoundary.tsx:51`, `src/components/ErrorBoundary.tsx:52`, `src/components/ErrorBoundary.tsx:72`, `src/components/ErrorBoundary.tsx:73`, `src/components/ErrorBoundary.tsx:74`, `src/components/ErrorBoundary.tsx:75`

```text
// Fallback lives in a function component so it can useTranslation — class
// components can't call hooks. onRetry flips the boundary back to children.
// ApiError/GatewayApiError carry the gateway's request id — surfacing it
// lets a dogfood report join straight to analytics_inference_requests.
// Dogfood beacon: a render crash the route boundary catches is exactly
// the failure class the CP can't see — report it (fire-and-forget).
// Per-route boundary: keying the class on pathname remounts it on navigation,
// resetting hasError so one crashed route can't wedge the whole console.
// Same-path ?search navigations keep the boundary (and its state) — the Retry
// button covers that case.
```
