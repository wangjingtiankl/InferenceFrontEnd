---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0537-reserved-options-are-a-coupled-menu-matrix-not-independent-selector-lists.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8ca6b6a50dcff8044e25015633f96854ff5fada50db02b75b1f77014680d87a1
---

# Frontend ADR-0537: Reserved options are a coupled menu matrix, not independent selector lists

## Context

Concurrency depends on speed/context, so independent lists can offer refused pairs.

## Decision

Menu is a matrix for one version. Mock only bounds measurement/ladders, so it publishes ladders rather than a second solver. No price/machine appears; quote owns price.

## Consequences

Console offers acceptable combinations while matrix shape stays production-like.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedOptions.ts:1`, `mock/handlers/registry/reservedOptions.ts:2`, `mock/handlers/registry/reservedOptions.ts:4`, `mock/handlers/registry/reservedOptions.ts:5`, `mock/handlers/registry/reservedOptions.ts:6`, `mock/handlers/registry/reservedOptions.ts:8`, `mock/handlers/registry/reservedOptions.ts:9`, `mock/handlers/registry/reservedOptions.ts:10`, `mock/handlers/registry/reservedOptions.ts:11`, `mock/handlers/registry/reservedOptions.ts:27`, `mock/handlers/registry/reservedOptions.ts:28`, `mock/handlers/registry/reservedOptions.ts:29`, `mock/handlers/registry/reservedOptions.ts:30`, `mock/handlers/registry/reservedOptions.ts:31`, `mock/handlers/registry/reservedOptions.ts:33`, `mock/handlers/registry/reservedOptions.ts:34`, `mock/handlers/registry/reservedOptions.ts:35`, `mock/handlers/registry/reservedOptions.ts:36`

```text
// The RESERVED MENU (ADR-0052 §#51) — the rungs the platform can back for ONE
// model version.
// It is a MATRIX, not three lists: the concurrency a version can carry
// depends on the speed and on the context, so the console can never offer a
// (speed, concurrency) pair the quote refuses at that speed.
// The mock's sellability rule does not couple the rungs (it refuses only what
// is off the ladders or unmeasured), so its menu publishes the ladders
// themselves: wire-faithful, not a second solver. No price and no machine
// fact rides on this face — the quote is where the price lives.
// GET /deployments/reserved/options — the MENU (ADR-0052 §#51): what the
// platform can back for ONE model version. It is a MATRIX, not three
// lists: the concurrency a version can carry depends on the speed and on
// the context, so the console can never offer a (speed, concurrency) pair
// the quote refuses at that speed.
// The mock's sellability rule does not couple the rungs (it refuses only
// what is off the ladders or unmeasured), so its menu publishes the
// ladders themselves: wire-faithful, not a second solver. No price and no
// machine fact rides on this face — the quote is where the price lives.
```
