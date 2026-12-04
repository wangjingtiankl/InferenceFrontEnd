---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0254-engine-created-svg-nodes-are-removed-for-strictmode-remounts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7b3defb35167a6f8647df72b912fcf36b91e7f9040de0b4e3f437efc90f11b24
---

# Frontend ADR-0254: Engine-created SVG nodes are removed for StrictMode remounts

## Context

React StrictMode mounts, unmounts, and remounts effects against the same scene.

## Decision

Track every engine-created node and remove all of them during cleanup.

## Consequences

Probe, tick, claim, and measurement nodes cannot double on the second mount.

See [archived source comments](archive/source-comments/0254-engine-created-svg-nodes-are-removed-for-strictmode-remounts.md).
