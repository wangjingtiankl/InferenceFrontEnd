---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0290: Menu roots and trigger use avoid nested interactive controls

## Context

This custom menu sits inside button-heavy cards and rows.

## Decision

Use a DIV trigger with menu/button ARIA roles, PORTAL its panel, and stop trigger pointer-down bubbling so enclosing stretched links do not navigate.

## Consequences

Keyboard and screen-reader roles remain clear without nested buttons.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/dropdown-menu.tsx:2`, `src/components/ui/dropdown-menu.tsx:3`, `src/components/ui/dropdown-menu.tsx:6`

```text
// Scope: trigger + anchored panel + items. No portal, no nested submenus,
// no virtualized lists — one anchor per menu is all current callers need.
// controls so Tab order works natively.
```
