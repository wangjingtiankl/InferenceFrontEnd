---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0222: Health probe calls the root ready endpoint without org scoping

## Context

Readiness is a platform-level framework probe outside /api.

## Decision

Call /ready literally and use a plain non-org query key; buildUrl owns the root-probe exemption.

## Consequences

The health check neither acquires an org nor violates the API URL boundary.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/HealthProbe.tsx:6`, `src/components/HealthProbe.tsx:7`, `src/components/HealthProbe.tsx:8`, `src/components/HealthProbe.tsx:9`

```text
// GET /ready health probe. /ready is a core probe at ROOT (outside the /api
// namespace) — buildUrl skips the prefix for /health + /ready, so this
// call-site stays literally '/ready'. The key is a plain non-org tuple
// (platform-level resource, no ?orgId=).
```
