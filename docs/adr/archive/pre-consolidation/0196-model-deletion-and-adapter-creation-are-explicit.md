---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0196-model-deletion-and-adapter-creation-are-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 14220a6bccc8303c9e0bfd5bc9538e91a2a5be7f9a50a517136103f8c4647388
---

# Frontend ADR-0196: Model deletion and adapter creation are explicit

## Context

The models resource and its wire-contract test cover soft deletion and BYO adapters.

## Decision

Treat delete as a soft lifecycle change with no restore route, keep list and detail semantics distinct, and allow tenant adapter creation only through the blobs path with inherited base detection while weight-file creation remains operator-only.

## Consequences

The UI cannot promise an undo, adapters cannot be treated as directly detectable manifests, and tenants cannot call operator-only creation paths.

See [archived source comments](archive/source-comments/0196-model-deletion-and-adapter-creation-are-explicit.md).
