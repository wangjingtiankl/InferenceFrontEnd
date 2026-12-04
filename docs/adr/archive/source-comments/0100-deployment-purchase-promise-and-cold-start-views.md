---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0100-deployment-purchase-promise-and-cold-start-views.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e517ce281b6408c9e1ee1f2c29b8e80966f9321ac04e9e0753becc017359429b
---

# Frontend ADR-0100: Deployment purchase promise and cold-start views

## Context

One deployment row shape represents prepaid reserved purchases, legacy reserved rows, and metered or internal deployments, and may carry two cold-start measurement shapes.

## Decision

Classify once with billingMode precedence, never invent a purchase promise for legacy rows, distinguish reserved from prepaid, and render measured P90 point ETAs separately from min-max intervals.

## Consequences

All deployment surfaces agree on product and renewal semantics, legacy rows are not mislabeled as prepaid, and the console never invents a ready time or machine identity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/declaredSpec.ts:1`, `src/lib/declaredSpec.ts:3`, `src/lib/declaredSpec.ts:4`, `src/lib/declaredSpec.ts:5`, `src/lib/declaredSpec.ts:6`, `src/lib/declaredSpec.ts:7`, `src/lib/declaredSpec.ts:9`, `src/lib/declaredSpec.ts:10`, `src/lib/declaredSpec.ts:11`, `src/lib/declaredSpec.ts:12`, `src/lib/declaredSpec.ts:15`

```text
// The purchase promise of a deployment row (ADR-0052 / #47).
// A deployment row no longer describes a machine — it describes what the
// tenant BOUGHT: the declared spec the quote was solved for, and the window
// the package covers. TWO ARMS publish that spec (ADR-0084): a token endpoint
// freezes (speed, context, concurrency), a speech endpoint (RTF,
// concurrency). `speedRtf` versus `speedTps` is the discriminant.
// A row bought before #47 carries neither: it predates the promise contract,
// so the console must not invent a promise for it. `toDeploymentView`
// (`src/lib/deploymentView.ts`) classifies such a row; this module only reads
// the promise off a row and formats it.
/** Read the promised spec off a deployment-shaped row (any wire shape).
 *  A row without one — or with a malformed one — yields null: the console
 *  never guesses a promise. */
```

### `src/lib/deploymentView.test.ts:1`, `src/lib/deploymentView.test.ts:2`, `src/lib/deploymentView.test.ts:3`, `src/lib/deploymentView.test.ts:4`, `src/lib/deploymentView.test.ts:79`, `src/lib/deploymentView.test.ts:80`, `src/lib/deploymentView.test.ts:81`, `src/lib/deploymentView.test.ts:82`

```text
// ADR-0041 / ADR-0052 — one classification for the two products sharing the
// deployment row shape. The list, the glance and the detail all read this, so
// the precedence (`billingMode` wins; a window without a mode is a legacy
// package) is pinned here instead of being re-derived per surface.
// gh #278 — the warming wait. Two wire shapes and the UI must not blur them:
// the P90 branch carries a point ETA, the measured branch carries only an
// interval and never a "ready by" time. Off the warming states (or with no
// measurement) nothing resolves, so nothing renders.
```

### `src/lib/deploymentView.ts:1`, `src/lib/deploymentView.ts:3`, `src/lib/deploymentView.ts:4`, `src/lib/deploymentView.ts:5`, `src/lib/deploymentView.ts:6`, `src/lib/deploymentView.ts:7`, `src/lib/deploymentView.ts:9`, `src/lib/deploymentView.ts:10`, `src/lib/deploymentView.ts:11`, `src/lib/deploymentView.ts:12`, `src/lib/deploymentView.ts:13`, `src/lib/deploymentView.ts:15`, `src/lib/deploymentView.ts:16`, `src/lib/deploymentView.ts:17`, `src/lib/deploymentView.ts:18`, `src/lib/deploymentView.ts:59`, `src/lib/deploymentView.ts:60`, `src/lib/deploymentView.ts:61`, `src/lib/deploymentView.ts:62`, `src/lib/deploymentView.ts:63`, `src/lib/deploymentView.ts:64`, `src/lib/deploymentView.ts:65`, `src/lib/deploymentView.ts:69`, `src/lib/deploymentView.ts:71`

```text
// What a deployment row IS — the one classification the console renders from.
// The wire carries TWO products on one row shape (ADR-0041/ADR-0052): a prepaid
// reserved endpoint (a purchase promise with a window) and a metered/internal
// row (no promise, no window). The optional fields that tell them apart used to
// be read with casts in every surface, so the list, the glance and the detail
// could each decide differently. `toDeploymentView` decides once.
// Precedence: `billingMode` wins. A row that names `metered` or `internal` is
// that, even if a stray reserved field rides along; a row without a billingMode
// is a package when it carries a reserved window (a row bought before ADR-0052
// froze the mode) and metered otherwise (the pre-Track-B wire default the list
// has always labelled 按量).
// A package is `prepaid` only when the wire says so. A legacy row that carries
// only a window is still reserved, but it is NOT prepaid: it predates the
// promise contract and its renewal surface, so the detail page keeps treating
// it that way.
// gh #278 — the measured cold-start wait the read publishes while a deployment
// warms. The wire ships TWO different shapes and the console must not blur them:
// at/above the analytics sample floor the slice has a P90 and a point ETA
// (`estimatedReadyAt`); below it there is only an observed min–max interval and
// NO percentile and NO ETA — so the interval branch renders as an interval and
// the UI never invents a "ready by" time it was not given. Card type/count are
// never on this payload: the wait is the slice's measured window, not the machine.
/** Slice P90 in whole seconds (never below 1). */
/** The backend's own `updatedAt + p90Ms`; null once the warming has
       *  outlived the measured window. Never recomputed here. */
```
