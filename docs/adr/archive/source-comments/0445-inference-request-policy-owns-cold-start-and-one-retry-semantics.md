---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5b288e28e5513ad41e0ba6aaa6e6678320077212afbc9606eff84bd7134ffc66
---

# Frontend ADR-0445: Inference request policy owns cold-start and one-retry semantics

## Context

useInferenceRunner delegates retry, hold, and countdown handling to requestWithPolicy.

## Decision

Keep 503 cold-start hold, exactly one abortable retry, and 429 countdown arming in requestWithPolicy. Surface a second 503 without another retry, and use one errKind for display.

## Consequences

Retry behavior is bounded and consistent, cancellation works, and UI code does not duplicate transport policy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/useInferenceRunner.ts:131`, `src/pages/playground/useInferenceRunner.ts:132`, `src/pages/playground/useInferenceRunner.ts:246`, `src/pages/playground/useInferenceRunner.ts:247`, `src/pages/playground/useInferenceRunner.ts:248`, `src/pages/playground/useInferenceRunner.ts:249`, `src/pages/playground/useInferenceRunner.ts:320`, `src/pages/playground/useInferenceRunner.ts:323`

```text
// Cold + retry display state — reset at run start, on success, and on clear.
// Clearing a cold hold mid-run is policy-owned (request-policy onColdStartEnd).
// Request policy (src/lib/request-policy.ts) owns the §4.3 caller-layer
// contract: 503 cold-start hold + single abortable retry, 429 countdown
// arming, and typed errors for non-OK responses. The hooks below are the
// display side of that contract.
// if retry already attempted and still 503, surface without second retry
// the retry countdown carries the wait (request-policy onRateLimited)
```
