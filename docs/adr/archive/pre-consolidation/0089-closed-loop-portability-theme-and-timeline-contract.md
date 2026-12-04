---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0089-closed-loop-portability-theme-and-timeline-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3b0783adee9d1a6f987e7ea25732e99286dc43eb6fc0022fea7eaf0ee6979185
---

# Frontend ADR-0089: Closed-loop portability theme and timeline contract

## Context

The figure was ported from a workspace prototype that is no longer present, but current integration constraints remain.

## Decision

Scope cl- classes/colors under .closed-loop, use landing fonts and theme classes, keep a 14-second CSS cycle aligned to script time, and let script write only var()/color-mix expressions.

## Consequences

Generic names collide, fixed script colors break themes, and duration drift makes the gate jump; the old prototype is provenance, not a dependency.

See [archived source comments](archive/source-comments/0089-closed-loop-portability-theme-and-timeline-contract.md).
