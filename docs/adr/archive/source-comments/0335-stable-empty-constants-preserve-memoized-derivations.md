---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0335-stable-empty-constants-preserve-memoized-derivations.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 25b56c040995951a999c41a4853a34d6b67ed261829a8be5ae3ad7c9fd6ece4c
---

# Frontend ADR-0335: Stable empty constants preserve memoized derivations

## Context

Inline empty arrays acquire a new identity on every render and invalidate dependent memoized calculations.

## Decision

Use module-level empty-array constants for absent query data.

## Consequences

Memoized line, model/version and probe-count derivations retain stable inputs and avoid render churn.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useInferenceLines.ts:30`

```text
/** The empty appended-pages list — a module-level constant so the memo over
 *  the lines below actually holds (an inline `[]` is a new identity every
 *  render). */
```

### `src/pages/deployments/useDeploymentsList.ts:8`

```text
/** The empty list is a CONSTANT, not a fresh `[]` per render — an inline literal
 *  would give the array a new identity every render and defeat the probe-counts
 *  memo inside useStateCountProbes (the lint flags exactly that). */
```

### `src/pages/deployments/useDeployWizard.ts:29`

```text
/** The empty lists are CONSTANTS, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the `useMemo`s that
 *  depend on it (the lint flags exactly that). */
```
