---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0374-dashboard-count-up-effects-live-inside-the-card-component.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: adf5f2ef05495120bff5fb251cf130e57d04db0c25df6c01dc68fe894d6781ef
---

# Frontend ADR-0374: Dashboard count-up effects live inside the card component

## Context

The reusable dashboard card owns the count-up hook rather than deriving animation state in a parent grid.

## Decision

Keep the count-up effect at card scope so each mounted card owns its own lifecycle and cleanup.

## Consequences

Grid rerenders do not restart unrelated animations, and unmounted cards release their effects.

See [archived source comments](archive/source-comments/0374-dashboard-count-up-effects-live-inside-the-card-component.md).
