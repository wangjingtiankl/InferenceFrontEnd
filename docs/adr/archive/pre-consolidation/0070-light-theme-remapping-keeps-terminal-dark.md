---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0070-light-theme-remapping-keeps-terminal-dark.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a323d6b9fbdfeb1ea0bf22644a2bc84467f8d81181067991994a862d70d14eb9
---

# Frontend ADR-0070: Light theme remapping keeps terminal dark

## Context

Console, landing and auth follow .light, but the terminal needs a dark substrate.

## Decision

Remap semantic surfaces and accents for light mode while explicitly preserving --enterprise-terminal as dark.

## Consequences

Light token changes must not lighten the terminal or code contrast breaks.

See [archived source comments](archive/source-comments/0070-light-theme-remapping-keeps-terminal-dark.md).
