---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7a120bc995f405c2d9a2d2e0512c93ebc03c9e8851deafbbd5bae3471eab418f
---

# Frontend ADR-0497: Gateway mock text, demo failures, cold starts, and Anthropic streams preserve exercisable behavior

## Context

Deterministic streams and retry states must work without model infrastructure.

## Decision

Token splits preserve trailing spaces. /429 and /quota force limits; scaled_to_zero transitions and returns 503, other non-serving states 503, failed returns DEPLOYMENT_UNHEALTHY. Anthropic streams reuse OpenAI chat.chunk frames.

## Consequences

Retry/cold-start/stream UI is testable and matches the backend translation boundary.

See [archived source comments](archive/source-comments/0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md).
