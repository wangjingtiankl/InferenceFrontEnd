---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0464-standard-envelope-peeling-and-endpoint-payload-wrappers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c43378092accb3185b44044c3d03441c1a164e7a547d9261b0b8dde4cae76057
---

# Frontend ADR-0464: Standard envelope peeling and endpoint payload wrappers

## Context

The contract suites exercise the same transport peel used by the console, then endpoint-specific extraction.

## Decision

Peel only the standard {success,data} envelope. Preserve multi-field payloads and endpoint wrappers for the matching resource fetcher; never infer a wrapper by guessing key names.

## Consequences

Flat objects, nested resource keys, and page objects all survive the peel without field loss or accidental flattening.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-acquisition.test.ts:2`, `mock/contract-acquisition.test.ts:3`, `mock/contract-acquisition.test.ts:4`

```text
// contract.test.ts, #37): every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.
```

### `mock/contract-auth.test.ts:2`, `mock/contract-auth.test.ts:3`, `mock/contract-auth.test.ts:4`

```text
// response must survive the frontend's own standard envelope peel (the exact
// function apiFetch runs), then yield the documented key the matching resource
// fetcher digs — the shape console pages consume.
```

### `mock/contract-billing.test.ts:2`, `mock/contract-billing.test.ts:3`, `mock/contract-billing.test.ts:24`, `mock/contract-billing.test.ts:25`, `mock/contract-billing.test.ts:116`, `mock/contract-billing.test.ts:128`, `mock/contract-billing.test.ts:129`

```text
// response must survive the frontend's own standard envelope peel, then yield
// the documented key the matching resource fetcher digs.
// `usage` is an OBJECT — the envelope peel keeps the wrapper for the
// billing fetcher to read verbatim.
// apiFetch peels {success,data:{deployment}} → observability digs .deployment
// apiFetch peels {success,data:{lines,nextCursor,…}} → the whole page object
// passes the envelope peel through verbatim.
```

### `mock/contract-deploy.test.ts:2`, `mock/contract-deploy.test.ts:3`, `mock/contract-deploy.test.ts:232`, `mock/contract-deploy.test.ts:233`

```text
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.
// apiFetch peels {success,data:{state,…,events}} → the whole bare object
// (multi-field payload passes the envelope peel through verbatim).
```

### `mock/contract-registry.test.ts:2`, `mock/contract-registry.test.ts:3`, `mock/contract-registry.test.ts:386`, `mock/contract-registry.test.ts:387`

```text
// mock response must survive the frontend's own standard envelope peel, then
// yield the documented key the matching resource fetcher digs.
// {success,data:{model, version, hubRef, stagedFiles, …}} — the envelope peel
// keeps the whole multi-part payload; resources/hubImport returns it verbatim.
```

### `mock/contract-reserved.test.ts:2`, `mock/contract-reserved.test.ts:3`, `mock/contract-reserved.test.ts:4`, `mock/contract-reserved.test.ts:5`

```text
// ADR-0052 / #47): the MENU face, the quote, the purchase, the renewal and the
// BILLING price table. Every mock response must survive the frontend's own
// standard envelope peel, then yield the documented key the matching resource
// fetcher digs.
```

### `mock/testkit.ts:13`, `mock/testkit.ts:14`, `mock/testkit.ts:15`

```text
// What each resource fetcher does under the new contract: peelEnvelope strips
// {success,data}; the fetcher then digs its endpoint's documented key. Siblings
// can never flip or drop fields the way the old key-name peeler did.
```
