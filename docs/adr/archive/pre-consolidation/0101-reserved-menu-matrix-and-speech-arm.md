---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0101-reserved-menu-matrix-and-speech-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1b56b044ec36e63cc6bb83bf5be725cb637cd975f82afb573aeab29a5b4cdf24
---

# Frontend ADR-0101: Reserved menu matrix and speech arm

## Context

Reserved endpoints publish priceable rungs as either a token speed/context/concurrency matrix or a speech RTF/concurrency matrix, without an explicit arm flag.

## Decision

Infer the arm from the wire shape, keep every selection inside the published matrix, snap each dimension upward to the next rung with a largest-rung fallback, and reseed declarations from the other arm using its default.

## Consequences

The console only offers configurations the quote can price, empty menus produce no declaration, and token and speech selections cannot be accidentally mixed.

See [archived source comments](archive/source-comments/0101-reserved-menu-matrix-and-speech-arm.md).
