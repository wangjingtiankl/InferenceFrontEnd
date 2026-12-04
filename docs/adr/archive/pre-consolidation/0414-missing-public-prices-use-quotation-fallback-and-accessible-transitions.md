---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9d50d7e1b3b3ff0b0cff15430e8f162c0acc5095efba38dd34ae6c7c99d3d7b6
---

# Frontend ADR-0414: Missing public prices use quotation fallback and accessible transitions

## Context

pricing.tsx handles absent rate-card entries, visually hidden status text, and fading price changes.

## Decision

Render “按需报价” when no published price exists, announce meaningful changes to assistive technology, and use fade motion only as progressive enhancement.

## Consequences

The UI never guesses a price or shows a dead dash, and reduced-motion users retain stable readable content.

See [archived source comments](archive/source-comments/0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md).
