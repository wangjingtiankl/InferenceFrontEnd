---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6cfe6d6a9bd3b4a610424c003e35c3514aec1c0bb9c779ab68d256e940be9d68
---

# Frontend ADR-0236: Org navigation marker is read during render to prevent stale-param reversion

## Context

The gate must distinguish a new navigation from the effect that writes the reconciled param back.

## Decision

Keep navChanged as a ref read during render; a state mirror would retrigger the effect and could restore a stale param.

## Consequences

Header switches, createOrg, deep links, and back/forward navigation converge without fighting.

See [archived source comments](archive/source-comments/0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md).
