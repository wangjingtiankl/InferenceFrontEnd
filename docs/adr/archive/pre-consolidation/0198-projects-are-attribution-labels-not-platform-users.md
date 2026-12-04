---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0198-projects-are-attribution-labels-not-platform-users.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2cd1fa310951216583ba252c1f3e05cdc8aef61862587fc49e2efb5a2617913c
---

# Frontend ADR-0198: Projects are attribution labels, not platform users

## Context

The projects resource covers client attribution, archival, usage, statements, and delivery packaging.

## Decision

Keep the end client out of the user model, reject new attribution or delivery work on archived projects, exclude org-level storage from project usage, define spend-line identity, and omit org and internal identifiers from white-label statements and exports.

## Consequences

Client work can be reconciled and delivered without creating shadow users or leaking internal tenancy details.

See [archived source comments](archive/source-comments/0198-projects-are-attribution-labels-not-platform-users.md).
