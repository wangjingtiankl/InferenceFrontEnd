---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0010-pre-push-hook-is-the-release-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b34c7fdb3485971ecc97180466900e665f4e4eb416008b8959438f9d42c40e33
---

# Frontend ADR-0010: Pre-push hook is the release gate

## Context

The repository has no CI, and OpenAPI drift checks require a sibling backend checkout.

## Decision

Run verification from .githooks/pre-push and keep the backend at ../InferenceAndTrain unless BACKEND_ROOT overrides it.

## Consequences

Clones without the hook or backend checkout cannot rely on the normal gate; LF is required for hook execution.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.githooks/pre-push:2`, `.githooks/pre-push:4`

```text
# Pre-push gate — this repo has no CI, so this hook IS the CI.
# sync:openapi:check needs the backend checkout at ../InferenceAndTrain.
```
