---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0174-api-key-wire-shape-preserves-the-one-time-secret.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08a0ce57d7880643ba8240c7f53140ede6d26c8ff6c654e1336d81ac710634d7
---

# Frontend ADR-0174: API key wire shape preserves the one-time secret

## Context

Framework API key types mirror the vendored module.

## Decision

Use keyPrefix rather than a prefix alias and return exactly key, keyId, and keyPrefix on creation.

## Consequences

The one-time plaintext secret is not confused with the display prefix or an invented response field.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:304`, `src/types/api.ts:305`

```text
// Wire parity with @saaskit/module-api-keys: list rows carry keyPrefix (no
// `prefix` alias); create answers exactly {key, keyId, keyPrefix} — plaintext once.
```
