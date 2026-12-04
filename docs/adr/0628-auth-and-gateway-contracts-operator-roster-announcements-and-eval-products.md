---
status: accepted
date: 2026-12-04
consolidates:
  - "0469"
  - "0470"
  - "0471"
  - "0472"
  - "0473"
  - "0474"
---

# Frontend ADR-0628: Auth and gateway contracts, operator roster, announcements, and eval products

## Context

This domain record consolidates ADR-0469 through ADR-0474. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0469 — Authentication API key and gateway wire contracts.** API keys use sk_ with the first eight characters as keyPrefix and no prefix alias. Empty scopes deny all. Phone OTPs are consumed on verify and retained for resend throttling; devCode replaces SMS only in the mock. Framework auth failures use the SaasKit envelope, while Anthropic streaming forwards OpenAI-compatible chunks.
- **ADR-0470 — Operator roster and non-operator test sessions.** The demo user is the declared platform operator; other seeded users are tenants. Missing users and an empty roster deny access. Tests mint a non-operator session directly because demoCookie can never exercise the roster 403.
- **ADR-0471 — Announcement visibility projection and operator boundary.** Public reads expose only live rows, pinned first, and omit operator internals. Scheduled rows stay hidden until their window. Admin reads and writes preserve the full projection and roster boundary.
- **ADR-0472 — Mock middleware routing session gate and direct test dispatch.** The mock owns /api plus root probes, strips /api before routing, and answers missing routes with mock.ROUTE_NOT_MOCKED to expose drift. Non-public routes require a live session; /v1 routes perform their own Bearer auth. Presigned blob sinks remain cookie-less. Gateway request ids are echoed in headers and errors, SSE aborts silently after disconnect, and direct handler tests must explicitly preserve the guard ordering they bypass.
- **ADR-0473 — Tenant-facing machine-data confidentiality.** Tenants declare work or a service promise; the platform chooses and prices the machine. Card identity, count, card-seconds, runtime details, and cost basis remain internal fulfillment or metering evidence. Tenant prices are quoted or charged amounts, not machine facts.
- **ADR-0474 — Evaluation products reports and accrued charges.** Single mode runs one leg and reports a pass rate with a Wilson interval; paired mode requires a base and reports a comparison. Both legs use the same capped examples and backend-equivalent normalization. The run charge is the sum of legs that ran; failed runs retain already-accrued debits and do not invent charges for unrun legs.

## Consequences

- **ADR-0469:** Console auth and gateway clients see production-compatible shapes and cannot succeed in the mock with credentials or scopes production rejects. See [archived source comments](archive/source-comments/0469-authentication-api-key-and-gateway-wire-contracts.md).
- **ADR-0470:** Operator checks fail closed and roster-denial paths remain testable. See [archived source comments](archive/source-comments/0470-operator-roster-and-non-operator-test-sessions.md).
- **ADR-0471:** Visitors cannot see scheduled or administrative data, while operators can exercise the complete lifecycle. See [archived source comments](archive/source-comments/0471-announcement-visibility-projection-and-operator-boundary.md).
- **ADR-0472:** Dev/preview stays backend-less without masking mock drift, and tests can validate middleware-only behavior deliberately. See [archived source comments](archive/source-comments/0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md).
- **ADR-0473:** Tenant wires cannot be reverse-engineered into card configuration or rate bands, and the mock does not teach the console to depend on hidden fields. See [archived source comments](archive/source-comments/0473-tenant-facing-machine-data-confidentiality.md).
- **ADR-0474:** Reports stay internally consistent, single and paired submissions cannot be confused, and partial failures remain financially visible. See [archived source comments](archive/source-comments/0474-evaluation-products-reports-and-accrued-charges.md).

## Sources

- [ADR-0469 — Authentication API key and gateway wire contracts](archive/pre-consolidation/0469-authentication-api-key-and-gateway-wire-contracts.md)
- [ADR-0470 — Operator roster and non-operator test sessions](archive/pre-consolidation/0470-operator-roster-and-non-operator-test-sessions.md)
- [ADR-0471 — Announcement visibility projection and operator boundary](archive/pre-consolidation/0471-announcement-visibility-projection-and-operator-boundary.md)
- [ADR-0472 — Mock middleware routing session gate and direct test dispatch](archive/pre-consolidation/0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md)
- [ADR-0473 — Tenant-facing machine-data confidentiality](archive/pre-consolidation/0473-tenant-facing-machine-data-confidentiality.md)
- [ADR-0474 — Evaluation products reports and accrued charges](archive/pre-consolidation/0474-evaluation-products-reports-and-accrued-charges.md)
