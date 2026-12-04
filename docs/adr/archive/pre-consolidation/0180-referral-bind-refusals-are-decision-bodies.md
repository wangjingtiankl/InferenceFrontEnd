---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0180-referral-bind-refusals-are-decision-bodies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 753f197f12ef5198ca3dc60e433aa160c15aa9c419cb877ca93179c1a554baaa
---

# Frontend ADR-0180: Referral bind refusals are decision bodies

## Context

The acquisition resource documents deposit-gated referral binding and state reads.

## Decision

Treat the HTTP 200 bind body as the decision, including bound=false refusals and the existing-binding no-op, rather than converting refusals into 5xx errors.

## Consequences

The UI can explain a recorded referral outcome without misclassifying it as a server failure.

See [archived source comments](archive/source-comments/0180-referral-bind-refusals-are-decision-bodies.md).
