---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0184-api-key-creation-validates-presence-not-a-prefix.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f4a8a9ad6487b8df1aa62249f3bd863460fc6dd7ed27c524fdd8b13ba18eb286
---

# Frontend ADR-0184: API key creation validates presence, not a prefix

## Context

The one-time secret regression test and create-response dig.

## Decision

Accept any nonempty newly returned secret beyond the public keyPrefix because the sk-style prefix is backend configuration.

## Consequences

A real secret with a different configured prefix is not discarded after a successful creation.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/apiKeys.test.ts:1`, `src/lib/resources/apiKeys.test.ts:2`, `src/lib/resources/apiKeys.test.ts:3`, `src/lib/resources/apiKeys.test.ts:4`, `src/lib/resources/apiKeys.test.ts:5`

```text
// gh #78 — the one-time secret dig. The console used to demand an `sk-` prefix,
// while the platform's own prefix is configuration (`@saaskit/module-api-keys`
// defaults it to `sk_`), so every real secret was dropped and the page still
// toasted success. The dig asserts no prefix; it only asks whether the response
// carries something the row does not already show.
```

### `src/lib/resources/apiKeys.ts:26`

```text
/**
 * The create response's one-time plaintext, or `null` when it did not arrive.
 *
 * `key` is the ONLY place the secret exists — the row keeps a hash and a public
 * `keyPrefix`, so a value lost here is lost for good (gh #78: the console used
 * to demand an `sk-` prefix, while the platform's own prefix is configuration
 * (`@saaskit/module-api-keys` defaults it to `sk_`), so every real secret was
 * silently dropped and the page still toasted success). The dig therefore
 * asserts nothing about the prefix: it asks whether the response carries a
 * secret at all — something longer than the prefix the row already shows.
 */
```
