---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0175-wire-wrappers-are-checked-against-openapi-key-sets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4af5be9107610a43977c9a281a6505e9ed041ae6964e87d32b31e18103f29eb9
---

# Frontend ADR-0175: Wire wrappers are checked against OpenAPI key sets

## Context

src/types/wire-contract.ts defines ExactKeys, SubsetKeys, and DigsKey and explains the wrapper-rename incident.

## Decision

Declare wrappers in resource modules, fail the build on renamed or invented dug keys, permit deliberately ignored additive fields, and use key-only checks for bare-tolerant unions.

## Consequences

A backend wrapper rename cannot reach the screen as an undefined read, while intentional compatibility shapes remain expressible.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/wire-contract.ts:1`, `src/types/wire-contract.ts:2`, `src/types/wire-contract.ts:3`, `src/types/wire-contract.ts:4`, `src/types/wire-contract.ts:5`, `src/types/wire-contract.ts:6`, `src/types/wire-contract.ts:9`, `src/types/wire-contract.ts:10`, `src/types/wire-contract.ts:11`, `src/types/wire-contract.ts:12`, `src/types/wire-contract.ts:13`, `src/types/wire-contract.ts:14`, `src/types/wire-contract.ts:15`, `src/types/wire-contract.ts:16`, `src/types/wire-contract.ts:17`, `src/types/wire-contract.ts:20`, `src/types/wire-contract.ts:21`, `src/types/wire-contract.ts:22`, `src/types/wire-contract.ts:23`, `src/types/wire-contract.ts:24`, `src/types/wire-contract.ts:26`, `src/types/wire-contract.ts:27`, `src/types/wire-contract.ts:28`, `src/types/wire-contract.ts:29`, `src/types/wire-contract.ts:31`, `src/types/wire-contract.ts:32`, `src/types/wire-contract.ts:116`, `src/types/wire-contract.ts:126`, `src/types/wire-contract.ts:135`

```text
// The wire contract — the console's declared WRAPPER for every route the
// backend's openapi.yaml gives a 200 schema for, checked against that schema.
// The reserved surface (ADR-0052/0084: quote, menu, purchase, renew, price
// table) and the sizing pair (serverless estimate + paid serverless deploy)
// are asserted here too — the quote per VERDICT, its 200 schema being a
// `sellable`-discriminated union.
// apiFetch peels the {success,data}/{data} envelope and hands the resource
// layer the payload UNDER it (src/lib/transport.ts). Every fetcher used to
// declare that layer as a hand-written literal AT THE CALL SITE — an
// unchecked assertion. Nothing compared it with the backend's contract, so a
// backend rename of a wrapper key (versions → items) left tsc silent, the
// runtime value undefined, and the page read a missing field as if it were
// data. The resource modules now declare their wrappers as named types, and
// the assertions below compare those key sets with the spec's — so the rename
// breaks the BUILD, at a line that names the route.
//   'console-only keys' → the console digs a key the spec does not have: the
//     backend renamed it, or the console invented it. The SPEC is the source
//     of truth — fix the console (and the mock, which must mirror it).
//   'spec-only keys' → the spec grew a key the console does not dig. That is
//     legal (an additive field), so assert the SUBSET form instead.
// The routes with no 200 SCHEMA to compare against are absent here — the
// @saaskit framework routes (/orgs/* with its /members, /api-keys): the spec
// DESCRIBES those responses but publishes no schema for them, so there is no
// key set to check.
// The spec types below come from src/types/openapi.d.ts, which
// `pnpm sync:openapi` regenerates from the backend's docs/openapi.yaml.
/**
 * The console's key set must EQUAL the spec's. A wrapper the console digs
 * and a wrapper the spec publishes name the same things.
 */
/**
 * The console's key set must be a SUBSET of the spec's. Used where the
 * console deliberately ignores wire fields — e.g. GET /balances carries
 * `receivableCents`, a retired debt concept no UI may be built on.
 */
/**
 * The key the console digs must exist on the wire. For the two routes whose
 * answer is tolerated BARE (the console reads `.estimate` and falls back to
 * the whole body), the wrapper is a union the key set cannot express.
 */
```
