---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0018-dark-recording-theme-for-terminal-readability.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1e81fdbcb0cc5651321fdb450187a0bd3cdffc7003ae83f08c5531594d66d1d1
---

# Frontend ADR-0018: Dark recording theme for terminal readability

## Context

The Playground terminal needs a dark surface and the landing aesthetic is dark.

## Decision

Launch the recording browser with colorScheme dark.

## Consequences

Theme changes must recheck recorded terminal contrast rather than relying on browser defaults.

See [archived source comments](archive/source-comments/0018-dark-recording-theme-for-terminal-readability.md).
