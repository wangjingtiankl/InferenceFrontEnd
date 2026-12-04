---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0290-menu-roots-and-trigger-use-avoid-nested-interactive-controls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 65d1fe14bba17e046394d8624e87f230aad61d10d6d8d51a9889a548e994a04b
---

# Frontend ADR-0290: Menu roots and trigger use avoid nested interactive controls

## Context

This custom menu sits inside button-heavy cards and rows.

## Decision

Use a DIV trigger with menu/button ARIA roles, PORTAL its panel, and stop trigger pointer-down bubbling so enclosing stretched links do not navigate.

## Consequences

Keyboard and screen-reader roles remain clear without nested buttons.

See [archived source comments](archive/source-comments/0290-menu-roots-and-trigger-use-avoid-nested-interactive-controls.md).
