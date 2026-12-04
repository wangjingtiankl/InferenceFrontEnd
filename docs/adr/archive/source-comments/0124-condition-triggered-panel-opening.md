---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0124-condition-triggered-panel-opening.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3ea200bf9843778525b474f7662569c19e2b8f61d1948303512e26567a44becd
---

# Frontend ADR-0124: Condition-triggered panel opening

## Context

Empty or failed list conditions should open a panel once without reopening it after the user deliberately closes it.

## Decision

Treat the condition as render-state, open only on its false-to-true transition, and require a new transition before opening again.

## Consequences

The panel opens in the same commit without an extra effect pass, user dismissal sticks while the condition remains true, and all shared call sites behave consistently.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/use-open-on.test.ts:1`, `src/lib/use-open-on.test.ts:2`, `src/lib/use-open-on.test.ts:3`, `src/lib/use-open-on.test.ts:9`, `src/lib/use-open-on.test.ts:10`, `src/lib/use-open-on.test.ts:36`, `src/lib/use-open-on.test.ts:37`

```text
// Guards the empty-list auto-open contract that eight pages share: the panel
// opens when the condition turns true, and a panel the user closed stays
// closed while the condition stays true.
// The probe owns the condition, so flipping it is a state update — a real
// re-render, not a re-render of an unchanged tree.
// The user closed the panel on an empty list: the panel must stay closed,
// otherwise "collapse" is a lie and the entry point is unreachable.
```

### `src/lib/use-open-on.ts:3`

```text
/**
 * Open a panel when a condition turns true.
 *
 * The condition is a fact about the world (the list came back empty, the
 * fetch failed), not a user action, so it belongs in the render: React's
 * "adjust state when a source changes" idiom opens the panel in the same
 * commit instead of a render behind, and without the extra effect pass.
 *
 * `onOpen` fires on the turn, not on every render the condition stays true,
 * so a panel the user closed stays closed until the condition turns again.
 */
```
