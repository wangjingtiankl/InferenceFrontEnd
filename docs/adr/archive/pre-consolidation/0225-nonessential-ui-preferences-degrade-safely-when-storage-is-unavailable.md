---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0225-nonessential-ui-preferences-degrade-safely-when-storage-is-unavailable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4853cf05b5c6a43073ca7ce7876438388e4fad040f863ff23e8ad9c1ab22eed0
---

# Frontend ADR-0225: Nonessential UI preferences degrade safely when storage is unavailable

## Context

Sidebar collapse and announcement dismissal use storage that can fail in privacy-restricted contexts.

## Decision

Treat write failure as session-only state and allow the announcement to return next session rather than blocking the UI.

## Consequences

Storage denial does not break navigation or announcement rendering.

See [archived source comments](archive/source-comments/0225-nonessential-ui-preferences-degrade-safely-when-storage-is-unavailable.md).
