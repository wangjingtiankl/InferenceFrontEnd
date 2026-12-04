---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0479-reserved-speech-declaration-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8fefb508fdcc0efb9741552c17b469ed36c28c6325e1cb28b9cd7e0249eda344
---

# Frontend ADR-0479: Reserved speech declaration arm

## Context

The reserved face supports token and speech declarations selected from detected model family.

## Decision

The speech arm uses RTF and concurrency, has no contexts key, and that absence is its wire discriminant. Measured ASR can be quoted; unmeasured TTS returns an empty menu with a speech-shaped refusal. Mixed or wrong-arm bodies are rejected, and counterfactuals never cross arms.

## Consequences

The console can distinguish arms without caller-supplied machine choice and never invents a sale for an unmeasured checkpoint.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-reserved.test.ts:536`, `mock/contract-reserved.test.ts:537`, `mock/contract-reserved.test.ts:538`, `mock/contract-reserved.test.ts:539`, `mock/contract-reserved.test.ts:573`, `mock/contract-reserved.test.ts:576`, `mock/contract-reserved.test.ts:601`, `mock/contract-reserved.test.ts:602`, `mock/contract-reserved.test.ts:608`, `mock/contract-reserved.test.ts:609`, `mock/contract-reserved.test.ts:618`, `mock/contract-reserved.test.ts:648`, `mock/contract-reserved.test.ts:649`, `mock/contract-reserved.test.ts:655`, `mock/contract-reserved.test.ts:678`, `mock/contract-reserved.test.ts:679`, `mock/contract-reserved.test.ts:705`, `mock/contract-reserved.test.ts:706`

```text
// The reserved SPEECH arm (ADR-0084): the same two faces, a different
// declaration shape. The ARM is the version's detected family, never the
// caller's choice — and `contexts` on the menu is the wire discriminant the
// console reads (its absence IS the speech arm).
/** The measured seeded ASR version (SenseVoiceSmall) — the platform can
   *  promise for it. */
/** The seeded TTS version — detected as a speech family, nothing measured:
   *  the empty-menu face. */
// Every rung is a speech rung — no contexts key anywhere. That shape is
// the arm discriminant the console reads (ADR-0084).
// A rung the menu publishes is a rung the quote can price — the menu
// never offers a declaration the quote refuses.
// No price and no machine fact on the menu face.
// The promise frozen on the row is the speech shape — no context field,
// no machine fact.
// The deployment row published by the read face keeps the same promise.
// A mixed body — the arm's own fields plus the other arm's — is a caller
// bug too, not a declaration to price.
// No sibling speech version exists, so no counterfactual is offered —
// and none may cross into the token arm's declaration shape.
```

### `mock/seed/registry.ts:183`, `mock/seed/registry.ts:184`, `mock/seed/registry.ts:185`, `mock/seed/registry.ts:186`, `mock/seed/registry.ts:187`, `mock/seed/registry.ts:188`, `mock/seed/registry.ts:244`, `mock/seed/registry.ts:245`

```text
// Speech models (ADR-0084) — the reserved face's second arm. The ARM is
// the version's detected family; the mock never learns it from a request.
// The ASR model is measured (architecture set), so its menu publishes the
// RTF × concurrency matrix and the quote sells. The TTS model has NO
// measured checkpoint — today's CosyVoice arm: an EMPTY menu with a
// speech-shaped refusal packet.
// Detected as a speech family, but nothing has been measured for it —
// the empty-menu refusal packet is the platform's honest answer.
```
