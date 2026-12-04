---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0440-cold-start-feedback-has-one-countdown-owner.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e5ba0510bdc5c2d2664fa4730da322695087e0d5d24bd537d6c36450d3e39c2d
---

# Frontend ADR-0440: Cold-start feedback has one countdown owner

## Context

StatusPills renders the cold-start hold state emitted by the inference request policy.

## Decision

Render the current cold-start state and countdown once; do not create a second timer or derive cold-start again from response text.

## Consequences

The user sees one consistent wait estimate and timer cleanup remains owned by the runner.

See [archived source comments](archive/source-comments/0440-cold-start-feedback-has-one-countdown-owner.md).
