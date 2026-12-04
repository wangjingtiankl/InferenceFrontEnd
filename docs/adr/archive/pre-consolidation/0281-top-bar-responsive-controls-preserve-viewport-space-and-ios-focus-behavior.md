---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0281-top-bar-responsive-controls-preserve-viewport-space-and-ios-focus-behavior.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b07476ad5911975190c1030c160a9e657162a8eae49c4e8caed3abcd02d178ac
---

# Frontend ADR-0281: Top-bar responsive controls preserve viewport space and iOS focus behavior

## Context

The header contains brand, org, notification, and preference controls on narrow screens.

## Decision

Use the square mark on small screens, cap caption height, allow only org select to shrink, keep native controls at 16px, and move compact preferences out of the constrained row.

## Consequences

Controls remain reachable without horizontal overflow or iOS zoom-on-focus.

See [archived source comments](archive/source-comments/0281-top-bar-responsive-controls-preserve-viewport-space-and-ios-focus-behavior.md).
