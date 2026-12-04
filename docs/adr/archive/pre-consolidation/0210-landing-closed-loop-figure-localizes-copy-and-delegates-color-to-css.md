---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0210-landing-closed-loop-figure-localizes-copy-and-delegates-color-to-css.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f885b08bb2c7fb02638f52cdd2c600083709fc946f21918ad234cc01fbff1ea6
---

# Frontend ADR-0210: Landing closed-loop figure localizes copy and delegates color to CSS

## Context

The same SVG serves Chinese and English public pages under class-driven light and dark themes.

## Decision

Inject all copy through i18n, express colors through CSS variables, and keep raw hex values in late.css.

## Consequences

One SVG supports both locales and themes without hard-coded copy or theme-invariant colors.

See [archived source comments](archive/source-comments/0210-landing-closed-loop-figure-localizes-copy-and-delegates-color-to-css.md).
