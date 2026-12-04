---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7ff14b1ebd2c26102a38eb69a92233a5dacc12a191c1e6226bad8c84d8f2afc6
---

# Frontend ADR-0472: Mock middleware routing session gate and direct test dispatch

## Context

The in-process mock runs before the Vite proxy, while handler tests often dispatch below the middleware.

## Decision

The mock owns /api plus root probes, strips /api before routing, and answers missing routes with mock.ROUTE_NOT_MOCKED to expose drift. Non-public routes require a live session; /v1 routes perform their own Bearer auth. Presigned blob sinks remain cookie-less. Gateway request ids are echoed in headers and errors, SSE aborts silently after disconnect, and direct handler tests must explicitly preserve the guard ordering they bypass.

## Consequences

Dev/preview stays backend-less without masking mock drift, and tests can validate middleware-only behavior deliberately.

See [archived source comments](archive/source-comments/0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md).
