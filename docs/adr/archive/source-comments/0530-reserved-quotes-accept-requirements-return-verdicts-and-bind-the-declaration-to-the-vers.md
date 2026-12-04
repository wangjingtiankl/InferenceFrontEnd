---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0530-reserved-quotes-accept-requirements-return-verdicts-and-bind-the-declaration-to-the-vers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6372f5e9245898bdb66e24ea5f998e9dcbd3a46f007b7ea59e4f9b180e95c7ac
---

# Frontend ADR-0530: Reserved quotes accept requirements, return verdicts, and bind the declaration to the version arm

## Context

Boundary is requirement in, package out; buyer does not choose a machine.

## Decision

Buyer declares model, speed, context and concurrency for an opaque frozen handle. Purchase needs no plan/idempotency key. Quote always returns 200 for verdicts/reasons/counterfactuals; only malformed 400 or unknown model/version 404 is transport failure. Version family selects speech/token arm and wrong arm is 400. No machine crosses.

## Consequences

Wizard renders unsellability and never sends machine or redundant key fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reserved.ts:1`, `mock/handlers/registry/reserved.ts:3`, `mock/handlers/registry/reserved.ts:4`, `mock/handlers/registry/reserved.ts:5`, `mock/handlers/registry/reserved.ts:6`, `mock/handlers/registry/reserved.ts:7`, `mock/handlers/registry/reserved.ts:9`, `mock/handlers/registry/reserved.ts:10`, `mock/handlers/registry/reserved.ts:11`, `mock/handlers/registry/reserved.ts:12`, `mock/handlers/registry/reserved.ts:14`, `mock/handlers/registry/reserved.ts:45`, `mock/handlers/registry/reserved.ts:46`, `mock/handlers/registry/reserved.ts:47`, `mock/handlers/registry/reserved.ts:48`, `mock/handlers/registry/reserved.ts:49`, `mock/handlers/registry/reserved.ts:50`, `mock/handlers/registry/reserved.ts:69`, `mock/handlers/registry/reserved.ts:70`, `mock/handlers/registry/reserved.ts:71`, `mock/handlers/registry/reserved.ts:72`, `mock/handlers/registry/reserved.ts:101`, `mock/handlers/registry/reserved.ts:102`

```text
// Reserved endpoints (ADR-0052 ticket #47) — REQUIREMENT IN, PACKAGE OUT.
// The buyer declares the model, the per-stream speed, the context window and
// the peak concurrency; the platform solves the arrangement, prices four
// all-inclusive windows and hands back an OPAQUE handle. The handle names
// the frozen arrangement, so the purchase body carries no plan at all — and
// no `idempotencyKey`, because the handle IS the idempotency key.
// The quote ALWAYS answers 200: unsellability is a VERDICT the console
// renders (a named reason plus the counterfactuals that would sell), not a
// transport failure. Only a malformed body (400) or an unknown model/version
// (404) is a transport failure.
// Nothing about the machine crosses this boundary.
// POST /deployments/reserved/quote — ADR-0052 decision 1: the buyer states
// the model, the per-stream speed, the context window and the peak
// concurrency; the platform answers with an OPAQUE handle and the four
// windows it will sell. The route ALWAYS answers 200 — unsellability is a
// VERDICT the console renders, not a transport failure. Only a malformed
// body (400) or an unknown model/version (404) is a transport failure.
// The ARM is the VERSION's fact (ADR-0084), never the caller's: the
// version's detected family decides which declaration shape is legal,
// and a body naming the OTHER arm is a caller bug — 400
// core.INVALID_ARGUMENT, never a sellability verdict.
// A refusal is a BODY: the named reasons plus the counterfactuals that
// would sell — never an HTTP error.
```
