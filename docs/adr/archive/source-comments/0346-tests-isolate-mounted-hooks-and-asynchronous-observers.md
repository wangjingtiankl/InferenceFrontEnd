---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dfccf6396ca38b364ab563548dc5ca570c7ac9e82187977f4547add7821c0f70
---

# Frontend ADR-0346: Tests isolate mounted hooks and asynchronous observers

## Context

Mounted org-scoped hooks can keep querying across tests, and TanStack Query batches observer notifications onto a macrotask after microtask flushing.

## Decision

Unmount hooks before resetting shared org state and settle query observers with a macrotask before assertions.

## Consequences

Call counts, seeded org state and rendered query results cannot leak between tests or be asserted before observers settle.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useInferenceLines.test.tsx:139`, `src/pages/billing/useInferenceLines.test.tsx:140`, `src/pages/billing/useInferenceLines.test.tsx:141`

```text
// Unmount FIRST: a still-mounted hook keeps its org-scoped query alive, and
// the next test's seedOrg() would re-enable it — a leftover walk writing
// into the next test's shared state.
```

### `src/pages/billing/useWallet.test.tsx:77`

```text
/**
 * Settle the query layer. `flush()` only drains microtasks, while TanStack
 * batches its observer notifications onto a macrotask, so the balance query of
 * a freshly-rendered component can still be pending after it returns.
 */
```

### `src/pages/deployments/StepReservedDeclaration.test.tsx:134`, `src/pages/deployments/StepReservedDeclaration.test.tsx:148`, `src/pages/deployments/StepReservedDeclaration.test.tsx:149`, `src/pages/deployments/StepReservedDeclaration.test.tsx:150`, `src/pages/deployments/StepReservedDeclaration.test.tsx:151`, `src/pages/deployments/StepReservedDeclaration.test.tsx:152`

```text
/** The hooks mounted by the tests — unmounted after each one, so a hook
 *  never outlives the test that mounted it. */
// A MOUNTED hook keeps quoting: it holds the menu query and re-quotes on
// every change of the declaration. A hook left mounted after a test would
// keep calling the shared mocks during the NEXT test, so the call counts
// would belong to two tests at once. Every hook is unmounted after its
// test.
```

### `src/pages/deployments/useDeploymentsList.test.tsx:122`

```text
// Unmount FIRST: a still-mounted hook keeps its org-scoped queries alive.
```
