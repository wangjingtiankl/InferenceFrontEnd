---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0350-reserved-refusals-are-authoritative-actionable-bodies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 999c4e2df3f48cc72291f6c3b3352d3e4f54b2472512d19787908018d2200a6d
---

# Frontend ADR-0350: Reserved refusals are authoritative actionable bodies

## Context

An unsellable quote or empty menu is a normal response body containing named reasons, platform detail and possible counterfactuals. Some historical capacity refusals share the over_limit code, and cold-start-budget refusals share the capacity axis but require a different remedy.

## Decision

Render the platform’s verdict and detail, distinguish capacity and cold-start-budget cases, offer no counterfactual where none can help, and make adoption replace the complete declaration and re-quote.

## Consequences

The buyer is not told to shrink a valid declaration, wait on a budget failure, or treat a refusal as a purchasable promise.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepReservedDeclaration.test.tsx:321`, `src/pages/deployments/StepReservedDeclaration.test.tsx:322`, `src/pages/deployments/StepReservedDeclaration.test.tsx:326`, `src/pages/deployments/StepReservedDeclaration.test.tsx:327`, `src/pages/deployments/StepReservedDeclaration.test.tsx:334`, `src/pages/deployments/StepReservedDeclaration.test.tsx:335`, `src/pages/deployments/StepReservedDeclaration.test.tsx:336`, `src/pages/deployments/StepReservedDeclaration.test.tsx:337`, `src/pages/deployments/StepReservedDeclaration.test.tsx:364`, `src/pages/deployments/StepReservedDeclaration.test.tsx:365`, `src/pages/deployments/StepReservedDeclaration.test.tsx:366`, `src/pages/deployments/StepReservedDeclaration.test.tsx:367`, `src/pages/deployments/StepReservedDeclaration.test.tsx:368`, `src/pages/deployments/StepReservedDeclaration.test.tsx:369`, `src/pages/deployments/StepReservedDeclaration.test.tsx:417`, `src/pages/deployments/StepReservedDeclaration.test.tsx:418`, `src/pages/deployments/StepReservedDeclaration.test.tsx:419`, `src/pages/deployments/StepReservedDeclaration.test.tsx:420`, `src/pages/deployments/StepReservedDeclaration.test.tsx:519`

```text
// 平台自己的细判上屏（`refusal.detail`）：wire 上拒绝只有两个 code，「为什么」在
// detail 里 —— 控制台不另编一句理由（没测 vs 算不出来是两种拒绝）。
// A refusal promises nothing: no promise block, only the counterfactuals
// (whose own numbers are the buyer's counterfactual, not a promise).
// The wire sends the capacity refusal under `over_limit`, so the code alone
// would render the over-limit badge and the "lower the speed, context or
// concurrency" advice — advice that cannot work against a sold-out band.
// The detail is the marker: the declaration was fine, the platform was full.
// The fourth code (ADR-0088) shares the capacity AXIS with no_capacity, so the
// tempting fold is the "no deliverable capacity right now, please try again
// later" copy — and that is the wrong remedy. Here the room exists and the
// declaration is fine; the platform's own measured window sits over the
// committed cold-start budget, so waiting changes nothing. The console renders
// the platform's verdict and the platform's detail, and invents no advice.
// An empty menu is the platform's refusal rendered on the MENU face
// (ADR-0052 §#60): there is no rung to declare, so there is nothing to
// quote — and the packet the platform hands over is what the console
// draws.
// The counterfactual replaced the whole declaration — it is re-sent as-is.
```

### `src/pages/deployments/StepReservedDeclaration.tsx:244`, `src/pages/deployments/StepReservedDeclaration.tsx:255`, `src/pages/deployments/StepReservedDeclaration.tsx:271`, `src/pages/deployments/StepReservedDeclaration.tsx:297`, `src/pages/deployments/StepReservedDeclaration.tsx:298`, `src/pages/deployments/StepReservedDeclaration.tsx:299`, `src/pages/deployments/StepReservedDeclaration.tsx:300`, `src/pages/deployments/StepReservedDeclaration.tsx:311`

```text
/* A named refusal is actionable: each reason names what to change, and
          the platform hands over the counterfactuals that would sell. */
/* An EMPTY menu is the same refusal, from the platform's own menu face
          (ADR-0052 §#60): there was no rung to declare, so nothing was
          quoted — the packet names the reasons and hands over the
          counterfactuals. */
/**
 * A refusal, drawn the same way wherever it came from.
 *
 * The quote's refusal and the empty menu's refusal are the SAME packet
 * (ADR-0052 §#60): the platform renders both, so the console draws them the
 * same way and never composes a refusal of its own. Where the platform CAN
 * name a counterfactual, the buttons are one-click: adopting one REPLACES the
 * whole declaration and re-quotes. A capacity refusal offers none — no cheaper
 * declaration buys back a card that cannot be delivered (gh #74).
 */
// The wire carries one over-limit code for two different refusals; a
// capacity refusal must not tell the buyer to shrink a declaration the
// platform already accepts (gh #74). The verdict, not the code, picks
// the badge and the advice.
/* 平台自己的细判（`refusal.detail`）：wire 上的 code 粗，
                  「为什么」在 detail 里（没测 vs 算不出来是两种拒绝，反事实不同）。
                  控制台不另编一句理由 —— 平台说它的，这里只把这句话摆出来。 */
```

### `src/pages/deployments/useDeployWizard.test.tsx:108`, `src/pages/deployments/useDeployWizard.test.tsx:362`, `src/pages/deployments/useDeployWizard.test.tsx:363`

```text
/** A refusal: the named reason plus the counterfactual that would sell. The
 *  alternative's params are a COMPLETE declaration of their own. */
// The declaration now IS the alternative's — a counterfactual replaces it
// wholesale, it is not a client-side tweak of the typed numbers.
```

### `src/pages/deployments/useReservedPath.ts:117`, `src/pages/deployments/useReservedPath.ts:118`, `src/pages/deployments/useReservedPath.ts:119`, `src/pages/deployments/useReservedPath.ts:120`, `src/pages/deployments/useReservedPath.ts:121`, `src/pages/deployments/useReservedPath.ts:122`, `src/pages/deployments/useReservedPath.ts:123`, `src/pages/deployments/useReservedPath.ts:124`, `src/pages/deployments/useReservedPath.ts:133`, `src/pages/deployments/useReservedPath.ts:134`, `src/pages/deployments/useReservedPath.ts:135`

```text
// The EFFECTIVE declaration — the buyer's choice snapped onto the menu's
// rungs. It is null until the menu has arrived: the menu IS the
// declaration's source, so nothing is declared before it lands.
//
// An EMPTY menu leaves it null too: the platform cannot back this version
// at all, so there is no rung to declare and NOTHING TO QUOTE (ADR-0052
// §#60). The menu's own refusal packet is the answer — it names the
// reasons and hands over the counterfactuals that would sell.
// The menu's REFUSAL PACKET — present only when the menu came back empty.
// It is the platform's rendering of the refusal, so the console draws it
// rather than composing one from its own rules (ADR-0052 §#60).
```
