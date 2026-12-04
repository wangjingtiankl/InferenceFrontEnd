---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0349-reserved-deployments-expose-usage-promises-never-machines.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a8b95d2d8866d4f9003bc2bf92c8b6093f27c7da504d0f60b0f7e1c6b2e8bac6
---

# Frontend ADR-0349: Reserved deployments expose usage promises, never machines

## Context

Reserved deployment sizing is an inverse platform problem: token versions declare speed, context and concurrency, while speech versions declare RTF and concurrency. The menu wire shape identifies the arm.

## Decision

Keep card, count, topology, plan and served arithmetic off the customer boundary; draw only platform-published rungs, snap declarations to them, re-quote live, and display the quote echo as the purchased promise.

## Consequences

The console cannot offer unpriced rungs or invent a machine, and legacy rows without a promise receive a legacy marker rather than fabricated data.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/DeploymentList.tsx:128`, `src/pages/deployments/DeploymentList.tsx:129`, `src/pages/deployments/DeploymentList.tsx:130`

```text
// ADR-0052: the row shows the PROMISE the tenant bought, never the
// machine behind it. A package bought before the promise contract
// has none — it gets the 历史包 badge, not an invented promise.
```

### `src/pages/deployments/DeployWizardSteps.tsx:39`, `src/pages/deployments/DeployWizardSteps.tsx:81`

```text
// The reserved summary is the PROMISE (the rungs), never a topology.
/* Step 3 is always the DECLARATION (ADR-0052): the buyer states the
            four usage numbers, the platform prices them. There is no machine
            to size — the console never enters sizing. */
```

### `src/pages/deployments/StepReservedDeclaration.test.tsx:1`, `src/pages/deployments/StepReservedDeclaration.test.tsx:2`, `src/pages/deployments/StepReservedDeclaration.test.tsx:3`, `src/pages/deployments/StepReservedDeclaration.test.tsx:4`, `src/pages/deployments/StepReservedDeclaration.test.tsx:5`, `src/pages/deployments/StepReservedDeclaration.test.tsx:6`, `src/pages/deployments/StepReservedDeclaration.test.tsx:7`, `src/pages/deployments/StepReservedDeclaration.test.tsx:8`, `src/pages/deployments/StepReservedDeclaration.test.tsx:9`, `src/pages/deployments/StepReservedDeclaration.test.tsx:10`, `src/pages/deployments/StepReservedDeclaration.test.tsx:11`, `src/pages/deployments/StepReservedDeclaration.test.tsx:12`, `src/pages/deployments/StepReservedDeclaration.test.tsx:13`, `src/pages/deployments/StepReservedDeclaration.test.tsx:14`, `src/pages/deployments/StepReservedDeclaration.test.tsx:15`, `src/pages/deployments/StepReservedDeclaration.test.tsx:95`, `src/pages/deployments/StepReservedDeclaration.test.tsx:456`

```text
// StepReservedDeclaration — the declaration step of the RESERVED path
// (ADR-0052). The buyer declares three usage numbers; the platform answers
// with the tiers it will sell. A refusal is a BODY, not an error: the panel
// renders the named reason and the one-click counterfactuals, and adopting a
// counterfactual replaces the WHOLE declaration and re-quotes — it is never a
// client-side transform of the typed numbers.
//
// ADR-0052 §#51: the three lists come from the PLATFORM (the menu), and the
// menu is a MATRIX — the concurrency a version can carry depends on the speed
// and on the context. The quote is LIVE: it re-solves on every change of the
// declaration, so the panel never asks for a price and never holds a stale
// one.
//
// i18n echoes keys, so the assertions target i18n keys and the raw promise
// string, not locale copy.
/** A SPEECH menu (ADR-0084): RTF rungs and the concurrency each reaches.
 *  No `contexts` anywhere — its absence is the wire's arm discriminant. */
// The arm is the menu's wire shape — never a request field.
```

### `src/pages/deployments/StepReservedDeclaration.tsx:19`, `src/pages/deployments/StepReservedDeclaration.tsx:73`, `src/pages/deployments/StepReservedDeclaration.tsx:74`, `src/pages/deployments/StepReservedDeclaration.tsx:75`, `src/pages/deployments/StepReservedDeclaration.tsx:76`, `src/pages/deployments/StepReservedDeclaration.tsx:199`, `src/pages/deployments/StepReservedDeclaration.tsx:327`, `src/pages/deployments/StepReservedDeclaration.tsx:328`

```text
/**
 * Step 3 for the RESERVED path (ADR-0052 decision 1, §#51).
 *
 * The buyer declares THREE USAGE NUMBERS and nothing else. There is no card
 * picker, no card count, no topology, no VRAM — the machine is invisible
 * here by construction, and the platform answers with the four
 * all-inclusive tiers it will sell.
 *
 * The three lists come from the PLATFORM: the menu (ADR-0052 §#51) is
 * solved by the same inverse the quote runs, so a rung this panel offers is
 * a rung the quote can price. The menu is a MATRIX, not three lists — the
 * concurrency a version can carry depends on the speed and on the context,
 * so each list narrows the next one.
 *
 * The quote is LIVE: it re-solves on every change of the declaration (§#51),
 * so this panel never asks for a price and never holds a stale one. The
 * promise shown is the quote's ECHO — the ladder-normalized rungs the
 * platform priced, which are what the tenant is promised.
 *
 * A refusal is not a dead end. The platform names the reason and offers the
 * counterfactuals that would sell; adopting one REPLACES the whole
 * declaration and re-quotes — it is never a client-side tweak of the
 * numbers above.
 */
// The TWO ARMS (ADR-0084) draw different declarations: the token arm's
// (speed, context, concurrency) matrix, or the speech arm's (RTF,
// concurrency) with no context axis. The arm is the menu's wire shape;
// `null` is a loading or empty menu, and neither has rungs to declare.
/* The promise the platform priced — the ladder-normalized rungs, not
          the raw input. */
// The params are arm-shaped (ADR-0084): a speech counterfactual
// has no context rung to key on.
```

### `src/pages/deployments/useDeployWizard.test.tsx:1`, `src/pages/deployments/useDeployWizard.test.tsx:2`, `src/pages/deployments/useDeployWizard.test.tsx:3`, `src/pages/deployments/useDeployWizard.test.tsx:4`, `src/pages/deployments/useDeployWizard.test.tsx:5`, `src/pages/deployments/useDeployWizard.test.tsx:6`, `src/pages/deployments/useDeployWizard.test.tsx:7`, `src/pages/deployments/useDeployWizard.test.tsx:8`, `src/pages/deployments/useDeployWizard.test.tsx:9`, `src/pages/deployments/useDeployWizard.test.tsx:10`, `src/pages/deployments/useDeployWizard.test.tsx:11`, `src/pages/deployments/useDeployWizard.test.tsx:12`, `src/pages/deployments/useDeployWizard.test.tsx:13`, `src/pages/deployments/useDeployWizard.test.tsx:14`, `src/pages/deployments/useDeployWizard.test.tsx:15`, `src/pages/deployments/useDeployWizard.test.tsx:91`, `src/pages/deployments/useDeployWizard.test.tsx:121`, `src/pages/deployments/useDeployWizard.test.tsx:272`, `src/pages/deployments/useDeployWizard.test.tsx:273`

```text
// useDeployWizard — the deploy wizard's step machine and its orchestration:
// searchParams-seeded initial step, select→step transitions that drop a
// stale quote, the declaration→quote→purchase chain, and the ONE request
// the purchase makes.
//
// ADR-0052 decision 2: the RESERVED path buys with a QUOTE HANDLE and never
// with a plan. The tests below pin that: the reserved purchase body carries
// a handle and no machine field, and a declaration change invalidates the
// quote so a stale handle can never be bought.
//
// ADR-0052 §#51: the MENU is the source of the rungs — the console draws
// its three lists from it and snaps the declaration onto them — and the
// quote is LIVE: it re-solves on every change of the declaration, so the
// console never asks for a price and never holds a stale one.
//
/** A sellable quote: the handle, the promise the platform priced (`echo` —
 *  the ladder-normalized rungs) and the four tiers. No machine fact appears —
 *  the wire has no field for one (ADR-0052 decision 2). */
/** The RESERVED path's step 4: model + version + a sellable quote. No plan is
 *  involved — the reserved path never sizes a machine. */
// The served arithmetic is the platform's choice (ADR-0052 decision 6) —
// the buyer never names it.
```

### `src/pages/deployments/useDeployWizard.ts:1`, `src/pages/deployments/useDeployWizard.ts:2`, `src/pages/deployments/useDeployWizard.ts:3`, `src/pages/deployments/useDeployWizard.ts:4`, `src/pages/deployments/useDeployWizard.ts:5`, `src/pages/deployments/useDeployWizard.ts:6`, `src/pages/deployments/useDeployWizard.ts:7`, `src/pages/deployments/useDeployWizard.ts:8`

```text
// useDeployWizard — the deploy wizard's step machine (ADR-0052).
//
// The wizard is RESERVED-ONLY: the buyer declares four usage numbers, the
// platform quotes them and prices four all-inclusive windows, and the
// purchase carries the quote's opaque HANDLE. There is no machine to pick,
// no card to count and no plan to validate — the console never enters
// sizing, so it calls none of the retired metered sizing routes.
//
```

### `src/pages/deployments/useReservedPath.ts:1`, `src/pages/deployments/useReservedPath.ts:2`, `src/pages/deployments/useReservedPath.ts:3`, `src/pages/deployments/useReservedPath.ts:4`, `src/pages/deployments/useReservedPath.ts:5`, `src/pages/deployments/useReservedPath.ts:6`, `src/pages/deployments/useReservedPath.ts:7`, `src/pages/deployments/useReservedPath.ts:8`, `src/pages/deployments/useReservedPath.ts:9`, `src/pages/deployments/useReservedPath.ts:10`, `src/pages/deployments/useReservedPath.ts:11`, `src/pages/deployments/useReservedPath.ts:12`, `src/pages/deployments/useReservedPath.ts:13`, `src/pages/deployments/useReservedPath.ts:14`, `src/pages/deployments/useReservedPath.ts:15`, `src/pages/deployments/useReservedPath.ts:16`, `src/pages/deployments/useReservedPath.ts:17`, `src/pages/deployments/useReservedPath.ts:18`, `src/pages/deployments/useReservedPath.ts:19`, `src/pages/deployments/useReservedPath.ts:20`, `src/pages/deployments/useReservedPath.ts:21`, `src/pages/deployments/useReservedPath.ts:22`, `src/pages/deployments/useReservedPath.ts:23`, `src/pages/deployments/useReservedPath.ts:24`, `src/pages/deployments/useReservedPath.ts:25`, `src/pages/deployments/useReservedPath.ts:26`, `src/pages/deployments/useReservedPath.ts:103`, `src/pages/deployments/useReservedPath.ts:104`, `src/pages/deployments/useReservedPath.ts:105`, `src/pages/deployments/useReservedPath.ts:113`, `src/pages/deployments/useReservedPath.ts:114`, `src/pages/deployments/useReservedPath.ts:163`, `src/pages/deployments/useReservedPath.ts:164`, `src/pages/deployments/useReservedPath.ts:165`, `src/pages/deployments/useReservedPath.ts:208`, `src/pages/deployments/useReservedPath.ts:209`, `src/pages/deployments/useReservedPath.ts:210`, `src/pages/deployments/useReservedPath.ts:211`

```text
// useReservedPath — the RESERVED path's menu, declaration and quote (ADR-0052).
//
// The reserved path is REQUIREMENT IN, PACKAGE OUT: the buyer states its
// usage numbers, the platform solves the arrangement and prices it. The usage
// numbers are ARM-SHAPED (ADR-0084): a token version takes (speed, context,
// concurrency), a speech version (RTF, concurrency). The arm is the version's
// own fact — the console learns it from the MENU (a speech rung has no
// `contexts`; plan Appendix A.1) and never lets the request choose.
//
// Three pieces live here:
//
//  1. The MENU (ADR-0052 §#51) — what the platform can actually back for the
//     chosen model version. It is solved by the same inverse the quote runs,
//     so every rung the console offers is a rung the quote can price.
//  2. The DECLARATION — the buyer's choice, snapped onto the menu's rungs.
//  3. The QUOTE — the prices, re-solved on EVERY change of the declaration
//     (§#51: the quote runs on every change).
//
// A refusal is a BODY, not an error: it carries the named reasons and the
// counterfactuals that would sell, and the buyer stays on the declaration
// step.
//
// No machine fact crosses this boundary: the request names the model, the
// version and the usage numbers, and nothing else. The served arithmetic is
// the platform's choice (ADR-0052 decision 6) — the buyer never names it.
//
// The MENU: what the platform can back for this model version. It is the
// source of the rungs the declaration is drawn from — the console never
// offers a rung the platform has not published.
// The arm is the MENU's wire shape (plan Appendix A.1). Null while the
// menu loads and for an empty menu: neither publishes a rung.
// The quote FOLLOWS the declaration: every change re-solves it (§#51). The
// effect keys on the arm's own scalars, so a token quote is never re-fired
// for a speech change (and the reverse).
// The buyer's choice, snapped onto the rungs the platform published: the
// console shows the rung it will be sold, not the number it asked for. A
// usage held from the other arm is replaced by that arm's default — the
// declaration shown always matches the menu's arm.
```
