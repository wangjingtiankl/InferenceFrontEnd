---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0177-compatibility-wrappers-use-the-matching-assertion-mode.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 57fe99db5fe5f2a03a3f28831d3bae1ca7a0b15d6270214d7779b41d436ba357
---

# Frontend ADR-0177: Compatibility wrappers use the matching assertion mode

## Context

Sizing bare-response tolerance and notification envelope shapes in src/types/wire-contract.ts.

## Decision

Use DigsKey where the whole body is an accepted fallback, compare notification routes against the spec data payload, and still exact-check dug payloads.

## Consequences

Compatibility does not weaken checks on the fields the console actually reads.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/wire-contract.ts:219`, `src/types/wire-contract.ts:220`, `src/types/wire-contract.ts:221`, `src/types/wire-contract.ts:222`, `src/types/wire-contract.ts:226`, `src/types/wire-contract.ts:227`, `src/types/wire-contract.ts:347`, `src/types/wire-contract.ts:348`, `src/types/wire-contract.ts:352`, `src/types/wire-contract.ts:353`, `src/types/wire-contract.ts:354`, `src/types/wire-contract.ts:355`

```text
// The free estimate's answer carries an OPTIONAL `estimate` (the console
// tolerates a bare estimate too — see the DigsKey block); the DIGGED payload
// is the spec's ServerlessEstimate schema. The paid deploy answers the same
// fields FLAT + deploymentId (the spec's allOf → an intersection here).
// The notifications routes answer the SaasKit envelope — apiFetch peels it and
// the console sees the `data` payload, so the spec side is the `data` object.
// The two routes whose answer is tolerated BARE: the console reads `.estimate`
// and falls back to the whole body, so the key SET cannot be compared.
// sizing — the tolerated-bare route's DUG payload is still key-set-checked:
// the five-field user view equals the spec's ServerlessEstimate schema
// exactly, and the paid deploy (a schema-bearing route) asserts its whole
// wrapper.
```
