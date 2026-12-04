---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 246ae81886100e8c74d100aa114034b6ccd84309a02349257df43a5531738b33
---

# Frontend ADR-0538: Unmeasured reserved menus return a platform refusal packet and arm-correct easiest declaration

## Context

No measurements means no menu, but UI needs platform-owned recovery.

## Decision

Return empty matrix plus reasons/re-solved counterfactuals, not error. Start from easiest rung of version arm because no declaration exists. Speech omits contexts; token alone carries that discriminant.

## Consequences

Console renders verdict without inventing alternatives or quoting an empty menu.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedOptions.ts:53`, `mock/handlers/registry/reservedOptions.ts:54`, `mock/handlers/registry/reservedOptions.ts:55`, `mock/handlers/registry/reservedOptions.ts:56`, `mock/handlers/registry/reservedOptions.ts:57`, `mock/handlers/registry/reservedOptions.ts:58`, `mock/handlers/registry/reservedOptions.ts:59`, `mock/handlers/registry/reservedOptions.ts:62`, `mock/handlers/registry/reservedOptions.ts:63`, `mock/handlers/registry/reservedOptions.ts:64`, `mock/handlers/registry/reservedOptions.ts:88`, `mock/handlers/registry/reservedOptions.ts:89`, `mock/handlers/registry/reservedOptions.ts:90`

```text
// Nothing has been measured for this checkpoint — the platform has no
// menu to publish. This is 暂不可售, not an error, and the face answers
// with the REFUSAL PACKET (ADR-0052 §#60): the named reasons and the
// counterfactuals that would sell, rendered by the platform so the
// console never has to invent one. The counterfactuals are built from
// the EASIEST rung, because there is no declaration to refuse yet —
// the buyer never chose one.
// The EASIEST declaration of the version's own arm — the buyer never
// chose one, and a token declaration cannot describe a speech
// endpoint (ADR-0084).
// A speech menu carries NO contexts (ADR-0084): an RTF rung and the
// concurrency rungs it reaches. Its shape is the wire's arm
// discriminant — `contexts` exists only on the token arm.
```
