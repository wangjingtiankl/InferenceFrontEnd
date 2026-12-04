---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0357-deployment-errors-preserve-product-boundary-guidance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 33888645cea93ffb10fb4fdfe0bcb8b4dbb87e110edd375e3286a4cce6f1b24e
---

# Frontend ADR-0357: Deployment errors preserve product-boundary guidance

## Context

Reserved menu and deployment failures include product-boundary and stale-session cases whose meaning cannot be reduced to a raw wire leaf.

## Decision

Route errors through the deployments error taxonomy, preserving mapped operator/product guidance and the standard fallback for unmapped codes.

## Consequences

An out-of-scope model names the licence/delivery route instead of telling the buyer merely to choose a smaller model.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepReservedDeclaration.test.tsx:397`, `src/pages/deployments/StepReservedDeclaration.test.tsx:398`, `src/pages/deployments/StepReservedDeclaration.test.tsx:399`

```text
// A 40B+ model is a PRODUCT boundary (ADR-0069); the class above it is
// served through the licence/delivery line (ADR-0070). The refusal cannot
// stop at "pick a smaller model" — it must name the platform's own route.
```

### `src/pages/deployments/useDeployWizard.ts:201`, `src/pages/deployments/useDeployWizard.ts:202`

```text
// deployments scope maps a stale-session deployment-lifecycle.OPERATOR_ONLY
// to guidance copy; every other code keeps formatApiError rendering.
```

### `src/pages/deployments/useReservedPath.ts:276`, `src/pages/deployments/useReservedPath.ts:277`, `src/pages/deployments/useReservedPath.ts:278`

```text
// gh #75 — a real error (the product-boundary 422) goes through the
// taxonomy so its mapped copy reaches the screen; an unmapped code keeps
// `code: message` via explainError's own fallback.
```
