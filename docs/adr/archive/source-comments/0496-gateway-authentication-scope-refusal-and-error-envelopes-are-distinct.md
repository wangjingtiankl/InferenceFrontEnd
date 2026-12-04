---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1b159c469a97f84a2703772e3f1c2fd8abf68dfd4f8e3e16d97a7e5a5064ac44
---

# Frontend ADR-0496: Gateway authentication, scope refusal, and error envelopes are distinct

## Context

Gateway uses Bearer keys, not console cookies.

## Decision

Gateway routes bypass console-session middleware but still require Bearer authorization in the handler. Only **, inference:*, or inference:read admits; empty scopes deny. Auth failure uses SaasKit api-keys envelope; scope failure uses Appendix-C permission_error/auth.FORBIDDEN. Usage feeds Billing rollups.

## Consequences

The UI distinguishes auth from authz and cookies are not gateway credentials.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/gateway.ts:1`, `mock/handlers/gateway.ts:2`, `mock/handlers/gateway.ts:3`, `mock/handlers/gateway.ts:27`, `mock/handlers/gateway.ts:158`, `mock/handlers/gateway.ts:184`, `mock/handlers/gateway.ts:185`, `mock/handlers/gateway.ts:186`, `mock/handlers/gateway.ts:192`, `mock/handlers/gateway.ts:193`, `mock/handlers/gateway.ts:194`, `mock/handlers/gateway.ts:195`

```text
// Inference gateway /v1/* — Bearer sk-* only (cookie ignored), OpenAI-compatible
// SSE for stream:true, Appendix-C error envelope + Retry-After, cold-start flow.
// Token accounting appends to the same hourly usage rollups Billing reads.
/**
 * The scope vocabulary the api-keys module uses (gh #106): `inference:read`,
 * the `inference:*` and `**` wildcards — and nothing else. An EMPTY list means
 * DENY-ALL (the framework's matchScope semantics, which the backend's
 * `requireInferenceScope` calls).
 */
// bearer-auth handled below (cookie never consulted)
// Backend parity (@saaskit/module-api-keys requireApiKey): the 401 throws
// into the framework's onError, so it leaves in the SaasKit envelope with
// the api-keys.* codes — NOT the Appendix-C gateway error shape.
// gh #106 scope gate: the key's scopes must admit the attempted operation
// (`inference:read`, or the `inference:*` / `**` wildcards). An absent/empty
// scope list is DENIED — fail closed — and the refusal rides the gateway's
// own Appendix-C shape (permission_error / auth.FORBIDDEN), like the backend.
```
