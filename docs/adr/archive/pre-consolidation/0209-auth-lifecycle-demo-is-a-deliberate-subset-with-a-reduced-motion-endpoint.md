---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0209-auth-lifecycle-demo-is-a-deliberate-subset-with-a-reduced-motion-endpoint.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1a3619db22c46166a67a444d88657617d30667ef6ea36eca4f913861f25d9dfe
---

# Frontend ADR-0209: Auth lifecycle demo is a deliberate subset with a reduced-motion endpoint

## Context

The auth shell animates a representative deployment lifecycle rather than the full wire-state enum.

## Decision

Use canonical state names but omit failed for this demo. Animate the fill with scaleX and freeze on ready for reduced motion.

## Consequences

The illustration stays consistent with deployment vocabulary without becoming a status authority or running timers for reduced-motion users.

See [archived source comments](archive/source-comments/0209-auth-lifecycle-demo-is-a-deliberate-subset-with-a-reduced-motion-endpoint.md).
