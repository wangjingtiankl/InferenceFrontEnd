---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0199-reserved-purchase-is-requirement-in-and-package-out.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0af3617b739ca7cd5b02df4e84985dc7d9e7ecabe292683f8593c33556882eb7
---

# Frontend ADR-0199: Reserved purchase is requirement in and package out

## Context

Reserved quote and purchase types, fetchers, and wire tests define the machine-free boundary.

## Decision

Accept only declared usage, return priced tiers or a 200 refusal body, purchase with the opaque quote handle as the idempotency key, replay byte-identical requests without a second debit, and start deployment server-side.

## Consequences

No client machine choice or client-generated idempotency key can alter the purchased arrangement or cause a double charge.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.test.ts:1`, `src/lib/resources/reservedEndpoints.test.ts:2`, `src/lib/resources/reservedEndpoints.test.ts:4`, `src/lib/resources/reservedEndpoints.test.ts:5`, `src/lib/resources/reservedEndpoints.test.ts:6`, `src/lib/resources/reservedEndpoints.test.ts:7`, `src/lib/resources/reservedEndpoints.test.ts:8`, `src/lib/resources/reservedEndpoints.test.ts:9`, `src/lib/resources/reservedEndpoints.test.ts:156`, `src/lib/resources/reservedEndpoints.test.ts:157`

```text
// reservedEndpoints resource — the wire contract of the reserved path
// (ADR-0052). These are the assertions that keep the boundary honest:
//  · the quote asks for FOUR usage numbers and names no machine field;
//  · the quote answers 200 in both cases — a refusal is a body, not an error;
//  · the purchase body carries the OPAQUE HANDLE and nothing else about the
//    machine; the handle IS the idempotency key, so no client key is sent;
//  · a replay of the same handle sends a byte-identical body, so the server
//    can answer 200 with the original deployment and skip the second debit.
// The handle is the only replay token: no per-call key that would make
// the two purchases look like two different orders.
```

### `src/lib/resources/reservedEndpoints.ts:4`, `src/lib/resources/reservedEndpoints.ts:5`, `src/lib/resources/reservedEndpoints.ts:6`, `src/lib/resources/reservedEndpoints.ts:7`, `src/lib/resources/reservedEndpoints.ts:8`, `src/lib/resources/reservedEndpoints.ts:10`, `src/lib/resources/reservedEndpoints.ts:11`, `src/lib/resources/reservedEndpoints.ts:12`, `src/lib/resources/reservedEndpoints.ts:13`, `src/lib/resources/reservedEndpoints.ts:290`, `src/lib/resources/reservedEndpoints.ts:323`

```text
// The purchase path is REQUIREMENT IN, PACKAGE OUT (ADR-0052 decision 2): the
// buyer declares 模型 + 速度 + 上下文 + 峰值并发 and receives four all-inclusive
// tier prices. Nothing about the machine crosses this boundary — no card type,
// count, band, TP/PP, VRAM or per-card rate — so no type here has a field for
// one, and adding one would be the regression this module exists to prevent.
// The quote answers 200 in BOTH cases: a refusal is a body, not an error. The
// body is a discriminated union on `sellable` — `true` carries the handle, the
// promise (`echo`) and the four tiers; `false` carries the named reasons and
// the counterfactuals that would sell.
/** POST /deployments/reserved/quote — declare usage, get the four tiers.
 *
 *  The request carries no machine field: the platform picks the card, the
 *  topology and the replica count, and answers with an opaque handle plus the
 *  tiers it will sell. A refusal is a 200 with `sellable: false` — the named
 *  reasons and the counterfactuals live in the body, not in an error. */
/** POST /deployments/reserved — prepaid purchase; the wallet is debited
 *  up-front inside the call (insufficient balance → error surfaces, no row).
 *
 *  The body carries the QUOTE HANDLE, never a plan: the arrangement was chosen
 *  server-side at quote time and the handle is what freezes it. The handle IS
 *  the idempotency key — the same handle with the same duration and name
 *  replays to the original deployment without a second debit, and the same
 *  handle with a different payload is refused (409 RESERVED_QUOTE_CONSUMED).
 *  So no client-generated key is sent: one would break the replay. */
```
