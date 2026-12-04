---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0171-eval-run-is-a-promise-and-a-price.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fb4a65dbca234a4382c62aaeba04b4d41b6f693122dfaa70edb4491ab369b0bd
---

# Frontend ADR-0171: Eval run is a promise and a price

## Context

EvalRun combines the refined scorer union with required nullable summary fields.

## Decision

Expose no machine facts and keep chargedCny as the single fee slot, null until money is actually charged.

## Consequences

Queued and running evaluations cannot appear charged, and tenant types cannot expose the execution machine.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:243`, `src/types/api.ts:244`, `src/types/api.ts:245`, `src/types/api.ts:247`, `src/types/api.ts:248`, `src/types/api.ts:249`, `src/types/api.ts:250`

```text
// Hand-written: embeds the refined EvalScorerConfig union (run.scorer.type
// narrowing is used in EvalDetail) and required `| null` summary fields the
// generated schema only has as optional.
// The tenant's run is a PROMISE and a PRICE, not a set of machine facts (#58):
// the card it ran on does not travel. `chargedCny` is the ONE fee slot — what
// was actually paid (#61) — NULL while the run is queued or running, because
// nothing has been charged for it yet.
```
