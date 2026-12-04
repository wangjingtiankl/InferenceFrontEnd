---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2977d316a43544fa39d6b9eb27e89fdfaf5a42a2ceae58ca31f485f55014f514
---

# Frontend ADR-0285: Confirmation reset is tested at assignment time, not only after effects

## Context

A passive reset can briefly commit a reopened dialog with the old token and enabled button.

## Decision

Observe every value assigned across close/reopen and reject any assignment of the previous token.

## Consequences

Tier 3 never has one committed frame with stale authorization.

See [archived source comments](archive/source-comments/0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md).
