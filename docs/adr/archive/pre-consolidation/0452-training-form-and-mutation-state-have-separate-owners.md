---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0452-training-form-and-mutation-state-have-separate-owners.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5de83de3615cf6951081de9044ea99ada730c2f3359e1494933047c77505ca4f
---

# Frontend ADR-0452: Training form and mutation state have separate owners

## Context

JobForm manages wizard/UI state while useJobActions owns server mutations.

## Decision

Keep form state updates and mutation call-shape construction separate; do not let mutation helpers implicitly reset the wizard.

## Consequences

Retries and server responses cannot erase valid user selections.

See [archived source comments](archive/source-comments/0452-training-form-and-mutation-state-have-separate-owners.md).
