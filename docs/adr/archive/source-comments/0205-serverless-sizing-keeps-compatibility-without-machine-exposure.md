---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0205-serverless-sizing-keeps-compatibility-without-machine-exposure.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 96f918d81b42f19fec1519885c20fd6108227b1a4dc0c4dc73f2efbeb6e319fc
---

# Frontend ADR-0205: Serverless sizing keeps compatibility without machine exposure

## Context

The sizing resource accepts the documented wrapper and legacy bare estimate while the deploy path is reserved-only.

## Decision

Dig only estimate or the whole declared estimate object, treat deploymentId pending as sold out, and expose no card or metered-create path.

## Consequences

Compatibility with older estimate responses does not reopen retired machine-facing sizing routes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/sizing.ts:2`, `src/lib/resources/sizing.ts:3`, `src/lib/resources/sizing.ts:4`, `src/lib/resources/sizing.ts:5`, `src/lib/resources/sizing.ts:7`, `src/lib/resources/sizing.ts:8`, `src/lib/resources/sizing.ts:9`, `src/lib/resources/sizing.ts:22`, `src/lib/resources/sizing.ts:25`

```text
// POST /sizing/serverless-estimate answers id-less domain objects
// (openapi documents {success, estimate}; a bare estimate is tolerated too) —
// the fetcher digs exactly those two declared shapes via a local
// `w.estimate ?? w`. Nothing else is guessed.
// The metered sizing routes are GONE from the console: the deploy path is
// reserved-only (the buyer declares usage, the platform solves the machine)
// and the console never names a card.
/** POST /deployments/serverless — estimate fields flat + deploymentId ('pending' = sold out). */
/** POST /sizing/serverless-estimate → { estimate } (openapi documents
 *  {success, estimate} — a bare estimate is tolerated too). */
```
