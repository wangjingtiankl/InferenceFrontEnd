---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ed22ec69fa6c66ac4c15a5fed3788c8a806e76640807abb514c79c29d34de5d9
---

# Frontend ADR-0369: Gateway key shape and masking do not assume a fixed platform prefix

## Context

The API-key field, gateway-key list, and their tests validate and render keys whose prefix is controlled by backend configuration.

## Decision

Validate a trimmed key by a conservative length and alphabet floor, not a hardcoded platform prefix. Mask using the actual delimiter and prefix so a public eight-character key prefix is not mistaken for a secret.

## Consequences

Production prefixes may change without frontend edits, malformed short values remain rejected, and copied/masked UI never guesses key structure.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/api-keys/KeyListSection.tsx:163`, `src/pages/api-keys/KeyListSection.tsx:164`

```text
// gh #78: mask off the prefix's own head, not a hardcoded `sk-` — prod keys
// start `sk_`, and the old test left those rows showing the prefix unmasked.
```

### `src/pages/playground/useApiKeyField.test.tsx:1`, `src/pages/playground/useApiKeyField.test.tsx:2`, `src/pages/playground/useApiKeyField.test.tsx:3`, `src/pages/playground/useApiKeyField.test.tsx:56`, `src/pages/playground/useApiKeyField.test.tsx:57`

```text
// useApiKeyField — gateway key lifecycle: sessionStorage init with demo-key
// fallback, the shape gate on save (gh #78: length only, never the platform's
// prefix), saved-pill flip, demo-key restore.
// gh #78: prod keys start `sk_` (the backend's configured prefix), and the row
// shows an 8-char public prefix that is not a usable secret.
```

### `src/pages/playground/useApiKeyField.ts:14`, `src/pages/playground/useApiKeyField.ts:15`, `src/pages/playground/useApiKeyField.ts:16`, `src/pages/playground/useApiKeyField.ts:17`

```text
// gh #78: never assert the platform's key prefix — the prefix is the backend's
// configuration (prod mints `sk_`), and an `sk-` gate here rejected every real
// key the console had just handed over. The floor is what still matters: the
// rows show an 8-char public prefix, and a pasted prefix must not pass as a key.
```
