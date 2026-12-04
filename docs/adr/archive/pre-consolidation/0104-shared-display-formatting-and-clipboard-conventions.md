---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0104-shared-display-formatting-and-clipboard-conventions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f42d1b664df2131bc15186b28d34ea6fe4b683d0d8a0b9ffadfba581d233b4ed
---

# Frontend ADR-0104: Shared display formatting and clipboard conventions

## Context

Prices, counts, byte sizes, identifiers, dates, relative times, and clipboard actions are reused across dense console views.

## Decision

Keep formatters pure and shared, preserve full identifiers in tooltips while shortening display values, show dates in the user locale and timezone, cache locale-specific relative-time formatters, and route clipboard writes through one non-throwing compatibility helper.

## Consequences

Views remain self-consistent and localized, large values are readable, reduced-motion and non-secure-context behavior is predictable, and transport envelope peeling stays outside view helpers.

See [archived source comments](archive/source-comments/0104-shared-display-formatting-and-clipboard-conventions.md).
