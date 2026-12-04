---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0294-modal-key-and-fallback-capture-work-through-react-transitions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6a2399e8591b07239dc62651141c085ca664eb0653857bf46a24038bd4bcf4ae
---

# Frontend ADR-0294: Modal key and fallback capture work through React transitions

## Context

Close callbacks and focus targets can be replaced by a parent render.

## Decision

Render children when open, bind a stable onClose callback to the current handler, and pass a function fallback that reads triggerRef at close time.

## Consequences

Closing is safe even if the trigger detached after opening and no stale callback is captured.

See [archived source comments](archive/source-comments/0294-modal-key-and-fallback-capture-work-through-react-transitions.md).
