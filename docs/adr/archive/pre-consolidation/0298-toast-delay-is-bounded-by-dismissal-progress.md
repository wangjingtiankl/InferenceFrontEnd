---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0298-toast-delay-is-bounded-by-dismissal-progress.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ac13d7dfaacf2eea85d49aa8b3ef9c92f976ac16e21dc994dd57bf73dc95722d
---

# Frontend ADR-0298: Toast delay is bounded by dismissal progress

## Context

A toast can be dismissed while its delayed close timer is still pending.

## Decision

Keep delayed-close state in the reducer, and start its timer from the current close progress when a new toast arrives.

## Consequences

Automatic dismissal remains smooth without resetting or orphaning timers.

See [archived source comments](archive/source-comments/0298-toast-delay-is-bounded-by-dismissal-progress.md).
