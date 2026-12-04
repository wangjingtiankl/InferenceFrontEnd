---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1fb0fb64bff58bbe5f8df93da21597411ad045ff6548cefebf6269ffe1cabc72
---

# Frontend ADR-0445: Inference request policy owns cold-start and one-retry semantics

## Context

useInferenceRunner delegates retry, hold, and countdown handling to requestWithPolicy.

## Decision

Keep 503 cold-start hold, exactly one abortable retry, and 429 countdown arming in requestWithPolicy. Surface a second 503 without another retry, and use one errKind for display.

## Consequences

Retry behavior is bounded and consistent, cancellation works, and UI code does not duplicate transport policy.

See [archived source comments](archive/source-comments/0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md).
