---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0137-interpolation-counts-must-render.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 31f70584f7c09342863ad06c9901785a061ce1bba558861119d310b4deb1308f
---

# Frontend ADR-0137: Interpolation counts must render

## Context

Locale regression suites for count plurals and the training resume quota.

## Decision

Require count-based translations to print the number, and separately guard the two-number current/max resume message that the generic count guard cannot see.

## Consequences

A missing placeholder cannot silently turn a numeric choice or quota into unit-only or numberless copy.

See [archived source comments](archive/source-comments/0137-interpolation-counts-must-render.md).
