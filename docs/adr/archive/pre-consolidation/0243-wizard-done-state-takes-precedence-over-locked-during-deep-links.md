---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bdca7020776cf3a8321f492ff1ccbd6a17a10395805c0e6791e390d6668e198d
---

# Frontend ADR-0243: Wizard done state takes precedence over locked during deep links

## Context

A deep-linked step can already contain values before its dependency query returns.

## Decision

Use the row header as progress, expand current, collapse done into a clickable summary, lock unreached steps, and treat done as authoritative while dependencies load.

## Consequences

Completed work is not misrepresented as inaccessible during transient loading.

See [archived source comments](archive/source-comments/0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md).
