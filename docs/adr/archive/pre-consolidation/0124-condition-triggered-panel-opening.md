---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0124-condition-triggered-panel-opening.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 39500cadcd599d1a019ceb760ce7e4adf5fe2fc2ee0de44bb00272848bc329e7
---

# Frontend ADR-0124: Condition-triggered panel opening

## Context

Empty or failed list conditions should open a panel once without reopening it after the user deliberately closes it.

## Decision

Treat the condition as render-state, open only on its false-to-true transition, and require a new transition before opening again.

## Consequences

The panel opens in the same commit without an extra effect pass, user dismissal sticks while the condition remains true, and all shared call sites behave consistently.

See [archived source comments](archive/source-comments/0124-condition-triggered-panel-opening.md).
