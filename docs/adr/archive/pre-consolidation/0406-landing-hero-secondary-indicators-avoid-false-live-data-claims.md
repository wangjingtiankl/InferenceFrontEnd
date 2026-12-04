---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9759f263d6a0a1959fece4674fceefae89f5d0eb19a520467c2a00e2c84ed0b6
---

# Frontend ADR-0406: Landing hero secondary indicators avoid false live-data claims

## Context

hero.tsx includes ruler, latency/live-state, and verification badge elements.

## Decision

Present these elements as illustrative interface cues rather than real-time customer metrics; preserve local-time or placeholder semantics and avoid duplicating live badges.

## Consequences

The visual does not imply telemetry or verification that is not actually available.

See [archived source comments](archive/source-comments/0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md).
