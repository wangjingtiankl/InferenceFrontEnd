---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 43be0ce567fa9582b4006b3540db1ef083928b9055ec82de54a45f4e51abf03e
---

# Frontend ADR-0493: API-key wire shapes and default scopes match production compatibility

## Context

Keys use query/body org scope; plaintext is returned once.

## Decision

Rows expose keyPrefix, not prefix, with null usage/revocation timestamps. Keys use sk_ and the first eight characters; absent or legacy empty scopes become **. Create returns exactly key, keyId, keyPrefix.

## Consequences

Copied mock keys work with production scope checks and plaintext remains one-time.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/keysNotify.ts:1`, `mock/handlers/core/keysNotify.ts:2`, `mock/handlers/core/keysNotify.ts:11`, `mock/handlers/core/keysNotify.ts:19`, `mock/handlers/core/keysNotify.ts:20`, `mock/handlers/core/keysNotify.ts:21`, `mock/handlers/core/keysNotify.ts:49`, `mock/handlers/core/keysNotify.ts:50`, `mock/handlers/core/keysNotify.ts:51`, `mock/handlers/core/keysNotify.ts:52`, `mock/handlers/core/keysNotify.ts:60`, `mock/handlers/core/keysNotify.ts:61`, `mock/handlers/core/keysNotify.ts:62`, `mock/handlers/core/keysNotify.ts:63`, `mock/handlers/core/keysNotify.ts:64`, `mock/handlers/core/keysNotify.ts:69`

```text
// API keys (plaintext returned once on create) + notifications inbox — the
// framework surfaces whose org scope resolves via ?orgId=/body, not the path.
// ── API keys (plaintext returned once on create; list never carries it) ──
// Wire parity with @saaskit/module-api-keys: the row carries keyPrefix
// (no `prefix` alias) and null lastUsedAt/revokedAt — the console type
// reads keyPrefix.
// Backend parity (@saaskit/module-api-keys): the prefix is configuration and
// defaults to `sk_`, and the stored `keyPrefix` is `key.slice(0, 8)`. The mock
// used to mint `sk-` with a 7-char prefix, so gh #78's dropped secret — a console
// that demanded `sk-` — could never show up in dev.
// gh #106: a create that leaves scopes unspecified (absent, or the
// legacy empty list) is stamped with the explicit unrestricted marker —
// the backend's `scopesOrUnrestrictedDefault`. The mock used to write
// ['inference'], a scope the platform never issues, so a key copied out
// of the mock would 403 on every /v1/* call in prod.
// Backend shape exactly: {key, keyId, keyPrefix} — plaintext shown once.
```
