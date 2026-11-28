---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0355: The wizard owns steps while the reserved hook owns quote lifecycle

## Context

Menu, declaration, quote and counterfactual state form one concern, while model/version selection controls wizard navigation. A quote is valid for exactly one model and version.

## Decision

Keep reserved orchestration in useReservedPath and invalidate the quote whenever model or version changes.

## Consequences

The step machine stays separate from pricing state and a stale handle cannot survive a model/version switch.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useDeployWizard.ts:86`, `src/pages/deployments/useDeployWizard.ts:87`, `src/pages/deployments/useDeployWizard.ts:88`, `src/pages/deployments/useDeployWizard.ts:214`, `src/pages/deployments/useDeployWizard.ts:215`, `src/pages/deployments/useDeployWizard.ts:216`

```text
// The RESERVED path lives in its own hook (ADR-0052): the menu, the
// declaration, the quote and the counterfactuals are one concern, and the
// wizard keeps the step machine.
// A quote names one model AND one version. Changing either makes the
// handle stale, so it goes with the declaration — the reserved hook
// drops a quote that was priced for another declaration.
```
