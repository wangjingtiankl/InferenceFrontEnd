---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0101-reserved-menu-matrix-and-speech-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e160d27aca4b6e9971b2a138305e2cebac17bfdae23feb2f1efec2339f3ea8c9
---

# Frontend ADR-0101: Reserved menu matrix and speech arm

## Context

Reserved endpoints publish priceable rungs as either a token speed/context/concurrency matrix or a speech RTF/concurrency matrix, without an explicit arm flag.

## Decision

Infer the arm from the wire shape, keep every selection inside the published matrix, snap each dimension upward to the next rung with a largest-rung fallback, and reseed declarations from the other arm using its default.

## Consequences

The console only offers configurations the quote can price, empty menus produce no declaration, and token and speech selections cannot be accidentally mixed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/reservedMenu.test.ts:1`, `src/lib/reservedMenu.test.ts:2`, `src/lib/reservedMenu.test.ts:3`, `src/lib/reservedMenu.test.ts:5`, `src/lib/reservedMenu.test.ts:6`, `src/lib/reservedMenu.test.ts:7`, `src/lib/reservedMenu.test.ts:35`, `src/lib/reservedMenu.test.ts:56`, `src/lib/reservedMenu.test.ts:57`, `src/lib/reservedMenu.test.ts:75`, `src/lib/reservedMenu.test.ts:76`, `src/lib/reservedMenu.test.ts:77`, `src/lib/reservedMenu.test.ts:81`, `src/lib/reservedMenu.test.ts:96`, `src/lib/reservedMenu.test.ts:106`, `src/lib/reservedMenu.test.ts:113`, `src/lib/reservedMenu.test.ts:114`, `src/lib/reservedMenu.test.ts:127`, `src/lib/reservedMenu.test.ts:128`

```text
// The RESERVED menu's snap rule (ADR-0052 §#51) — the console's declaration
// is drawn from the platform's published rungs, and the snap is the same rule
// the quote's ladder applies: the platform sells the NEXT rung up.
// The invariant that matters: a rung the console offers is a rung the quote
// can price. A snap that returned a value the menu does not publish would
// put "the menu said yes, the quote said 暂不可售" back on the table.
/** A speech menu (ADR-0084): RTF rungs and the concurrency each reaches —
 *  no `contexts` anywhere, which IS the arm discriminant. */
// 100 tok/s is sold as the 128 rung; 10 000 tokens of context as the
// 16 384 rung — and that pair carries 16 streams, not 4.
// 64 tok/s carries 8192 ctx with 4 or 8 streams; 128 tok/s carries the
// same context with 8 or 16 only. Moving the speed therefore moves the
// concurrency with it — a flat list would have offered 4 there.
// And the context follows: 16384 ctx at 128 tok/s carries 16 streams.
// An EMPTY menu publishes no rung, so it names no arm.
// The token readers never see a speech rung (and the reverse).
// 1.5× is sold as the 2× rung; 3 streams as the 4 rung AT THAT RTF (the
// 2× row does not reach 1, so the matrix is still not two lists).
// The console's opening state is a token triple; a speech menu never
// snaps it as if it were a speech declaration (nor the reverse).
```

### `src/lib/reservedMenu.ts:1`, `src/lib/reservedMenu.ts:2`, `src/lib/reservedMenu.ts:4`, `src/lib/reservedMenu.ts:5`, `src/lib/reservedMenu.ts:6`, `src/lib/reservedMenu.ts:7`, `src/lib/reservedMenu.ts:8`, `src/lib/reservedMenu.ts:10`, `src/lib/reservedMenu.ts:11`, `src/lib/reservedMenu.ts:12`, `src/lib/reservedMenu.ts:13`, `src/lib/reservedMenu.ts:14`, `src/lib/reservedMenu.ts:15`, `src/lib/reservedMenu.ts:17`, `src/lib/reservedMenu.ts:18`, `src/lib/reservedMenu.ts:19`, `src/lib/reservedMenu.ts:35`, `src/lib/reservedMenu.ts:43`, `src/lib/reservedMenu.ts:50`, `src/lib/reservedMenu.ts:59`, `src/lib/reservedMenu.ts:129`

```text
// The RESERVED menu (ADR-0052 §#51) — the platform's answer to "what can you
// actually promise for this model version?".
// The menu is a MATRIX, not three independent lists: the concurrency a
// version can carry depends on the speed and on the context, because the
// arrangement that carries a higher speed may not carry the concurrency. A
// flat list of concurrencies would offer a (speed, concurrency) pair the
// quote refuses at that speed — the exact hole this face exists to close.
// TWO ARMS live behind the same menu route (ADR-0084): a token version
// publishes (speed, context, concurrency), a speech version (RTF,
// concurrency) with no context axis. The wire carries no arm flag — the
// presence of `contexts` on a speed rung IS the discriminant (plan Appendix
// A.1), and `reservedMenuArm` reads it there. An EMPTY menu publishes no rung
// at all, so it names no arm; there is nothing to snap either way.
// Everything here is PURE: no fetch, no state. The console draws its selects
// from the menu and snaps the buyer's choice onto the rungs the platform
// published, so a rung the console offers is a rung the quote can price.
/** A buyer's declaration, arm-shaped: `speedRtf` versus `speedTps` is the
 *  discriminant, exactly as on the wire. */
/** The console's opening declaration before the menu arrives — the platform
 *  snaps it onto its own rungs. */
/** The menu's arm, read off the wire's own shape (plan Appendix A.1): a token
 *  rung carries `contexts`, a speech rung carries only `peakConcurrency`.
 *  Null for an EMPTY menu — it publishes no rung, so it names no arm. */
/**
 * The rung the platform sells for a wanted value: the SMALLEST offered rung
 * at or above it (the platform sells the next rung up — a declared 100 tok/s
 * is sold as the 128 rung), or the LARGEST offered rung below it when the
 * menu stops short of what was wanted. Null when nothing is offered.
 * `options` must be ascending — every caller passes a sorted rung list.
 */
/**
 * Snap a usage declaration onto the menu's rungs. The snap is the SAME rule
 * on every dimension of the menu's arm, so the result is always a
 * declaration the menu publishes. A usage of the OTHER arm (the console's
 * opening default, or a declaration kept across a version switch) snaps from
 * that arm's default instead — an LLM triple cannot describe a speech
 * endpoint. Null when the menu publishes nothing at all for this version.
 */
```
