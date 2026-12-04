---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0121-theme-initialization-and-cross-tab-synchronization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e3cce72fc1b45b7c2d05bcf4c4d4da99965a3d720d534bb08139cf25c476ae0c
---

# Frontend ADR-0121: Theme initialization and cross-tab synchronization

## Context

An early script applies the theme before React, while users can change system preferences and theme settings in other tabs.

## Decision

Reconcile React state with the DOM on mount, follow system changes only in system mode, support modern and legacy media-query listeners, and synchronize valid theme changes across tabs.

## Consequences

The initial theme does not flash back to a default, system preference remains live, and unavailable storage degrades to the system theme.

See [archived source comments](archive/source-comments/0121-theme-initialization-and-cross-tab-synchronization.md).
