---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0222-health-probe-calls-the-root-ready-endpoint-without-org-scoping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8f414328ea542c90c64ec960fc058f84617fcceaa10ca2f25bae3b6010c619f3
---

# Frontend ADR-0222: Health probe calls the root ready endpoint without org scoping

## Context

Readiness is a platform-level framework probe outside /api.

## Decision

Call /ready literally and use a plain non-org query key; buildUrl owns the root-probe exemption.

## Consequences

The health check neither acquires an org nor violates the API URL boundary.

See [archived source comments](archive/source-comments/0222-health-probe-calls-the-root-ready-endpoint-without-org-scoping.md).
