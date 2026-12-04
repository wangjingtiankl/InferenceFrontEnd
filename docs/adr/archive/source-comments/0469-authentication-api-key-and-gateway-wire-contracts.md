---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0469-authentication-api-key-and-gateway-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 882243755a44366ba966e2f2e7bf1c2ae20b205d27f1bdab454ba6e91a6eab77
---

# Frontend ADR-0469: Authentication API key and gateway wire contracts

## Context

Mock authentication must preserve backend key, OTP, scope, and error-envelope behavior.

## Decision

API keys use sk_ with the first eight characters as keyPrefix and no prefix alias. Empty scopes deny all. Phone OTPs are consumed on verify and retained for resend throttling; devCode replaces SMS only in the mock. Framework auth failures use the SaasKit envelope, while Anthropic streaming forwards OpenAI-compatible chunks.

## Consequences

Console auth and gateway clients see production-compatible shapes and cannot succeed in the mock with credentials or scopes production rejects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-auth.test.ts:77`, `mock/contract-auth.test.ts:78`, `mock/contract-auth.test.ts:89`, `mock/contract-auth.test.ts:90`, `mock/contract-auth.test.ts:222`, `mock/contract-auth.test.ts:223`

```text
// No `prefix` alias — the mock must not paper over a shape the console
// got wrong against the real backend.
// gh #78: the mock mints the backend's own shape — `sk_` prefix, keyPrefix = the
// first 8 chars — so a console that hardcodes a prefix fails here, not in prod.
// /v1/* is public at the gate — the gateway enforces its own Bearer sk-*
// auth and answers in its own dialect (SaasKit envelope, api-keys.* code).
```

### `mock/gateway.test.ts:25`, `mock/gateway.test.ts:26`, `mock/gateway.test.ts:68`, `mock/gateway.test.ts:69`, `mock/gateway.test.ts:70`, `mock/gateway.test.ts:177`, `mock/gateway.test.ts:178`, `mock/gateway.test.ts:179`

```text
// requireApiKey throws into the framework onError — the 401 leaves in the
// {success:false,error:{code}} envelope, NOT the Appendix-C gateway shape.
// The scope vocabulary is `inference:read` / `inference:*` / `**` — and an
// EMPTY list means DENY-ALL (the backend's requireInferenceScope fails
// closed). The mock used to resolve a key by value alone, so a scope that
// Backend parity: the streaming leg pipes the runtime's OpenAI-compatible
// chat.chunk frames verbatim (translateResponse only runs non-stream), so
// no message_start/content_block_delta event names exist on the wire.
```

### `mock/phone.test.ts:1`, `mock/phone.test.ts:2`, `mock/phone.test.ts:3`

```text
// Phone OTP wire shapes (/auth/phone/*) — mirrors module-auth codes: 60s
// resend interval, consumed-on-verify codes, unknown phone login → 404
// USER_NOT_FOUND. The mock surfaces the OTP as `devCode` (no SMS channel).
```

### `mock/rows.ts:13`, `mock/rows.ts:14`, `mock/rows.ts:24`, `mock/rows.ts:43`

```text
// plaintext — mock only, never a real credential store
// E.164, set by /auth/phone/register (email becomes <phone>@phone.local)
// kept after consume so the 60s resend interval still applies
// plaintext sk-* — mock gateway matches on it
```

### `mock/testkit.ts:19`

```text
/** The error code of a failed mock answer — the SaasKit error envelope is
 *  `{success:false, error:{code,message}}`, read with a runtime check. */
```
