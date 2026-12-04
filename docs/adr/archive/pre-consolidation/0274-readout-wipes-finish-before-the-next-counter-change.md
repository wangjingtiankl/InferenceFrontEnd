---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0274-readout-wipes-finish-before-the-next-counter-change.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 52090f28e62156bad7503bb42e74b578d16865c29b8cbeff5eecffc410b64035
---

# Frontend ADR-0274: Readout wipes finish before the next counter change

## Context

Stage and metric text update on independent cadences.

## Decision

Keep each wipe duration shorter than the interval between counter updates.

## Consequences

Readouts never remain half-wiped when their value changes.

See [archived source comments](archive/source-comments/0274-readout-wipes-finish-before-the-next-counter-change.md).
