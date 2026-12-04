---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0010-pre-push-hook-is-the-release-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5cd2ff66c8796a669514c4c7bd164f6a5b5e10c65a71d1af73e3f87213d6aed0
---

# Frontend ADR-0010: Pre-push hook is the release gate

## Context

The repository has no CI, and OpenAPI drift checks require a sibling backend checkout.

## Decision

Run verification from .githooks/pre-push and keep the backend at ../InferenceAndTrain unless BACKEND_ROOT overrides it.

## Consequences

Clones without the hook or backend checkout cannot rely on the normal gate; LF is required for hook execution.

See [archived source comments](archive/source-comments/0010-pre-push-hook-is-the-release-gate.md).
