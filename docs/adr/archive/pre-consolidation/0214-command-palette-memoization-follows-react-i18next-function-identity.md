---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0214-command-palette-memoization-follows-react-i18next-function-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a864bd2d2016197763cc7c8799f9442fb8105480416eeb6293b5c7209c8edfda
---

# Frontend ADR-0214: Command palette memoization follows react-i18next function identity

## Context

Palette labels are derived from translated navigation and entity data.

## Decision

Keep tr as a type assertion rather than a wrapper. Depend on tr/t, which react-i18next rebinds on languageChanged; i18n.language is redundant.

## Consequences

Language switches recompute labels without a second trigger or stale memo.

See [archived source comments](archive/source-comments/0214-command-palette-memoization-follows-react-i18next-function-identity.md).
