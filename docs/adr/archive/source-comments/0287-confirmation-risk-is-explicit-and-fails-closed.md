---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0287-confirmation-risk-is-explicit-and-fails-closed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6def4321fbdf9069ff9253c8a7fa6816c46aa33eb2dc7a4ddd82fb79e212e374
---

# Frontend ADR-0287: Confirmation risk is explicit and fails closed

## Context

Actions have different blast radii and not every caller supplies a risk tier.

## Decision

Represent routine/guarded/irreversible risks, refuse to render unconfigured irreversible copy, use low-risk defaults where safe, and reserve red emphasis for Tier 3.

## Consequences

Higher-risk operations cannot accidentally reuse light confirmation language.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.tsx:32`, `src/components/ui/confirm-dialog.tsx:56`, `src/components/ui/confirm-dialog.tsx:63`, `src/components/ui/confirm-dialog.tsx:108`, `src/components/ui/confirm-dialog.tsx:109`, `src/components/ui/confirm-dialog.tsx:110`, `src/components/ui/confirm-dialog.tsx:114`, `src/components/ui/confirm-dialog.tsx:115`

```text
/**
 * The confirmation tiers — how much friction a blast radius earns.
 *
 *  · TIER 2 (the default): a modal, the resource's name and the consequence.
 *    Bounded blast radius, reversible, or trivially rebuilt.
 *  · TIER 3 (strengthened): the modal PLUS a token the operator must TYPE
 *    (`requirePhrase`). Only for actions that cannot be undone — a revoked
 *    API key breaks live traffic the moment it lands, a cancelled training
 *    job burns the compute it already spent and drops the unsaved progress.
 *    The token gates the confirm button AND the Enter shortcut, and it is
 *    cleared every time the dialog opens.
 *
 * There is deliberately NO tier 1 (one-click delete + undo toast): an undo
 * the platform cannot perform would be a lie. The backend exposes no
 * restore/undo route for the resources this dialog guards, and the Toast
 * primitive has no action slot to hang one on.
 */
/**
   * The visual tier: 'destructive' warns (a red triangle + a destructive
   * button), 'default' stays neutral for actions that are not destructive —
   * a role change, a purchase. It says nothing about the friction: that is
   * `requirePhrase`.
   */
/**
   * Tier 3 — the token the operator must type before the confirm unlocks.
   * An empty token fails CLOSED: the gate never unlocks on a blank phrase,
   * so a mis-wired caller cannot turn tier 3 into tier 2.
   */
// Fail CLOSED: an empty token must never unlock the gate — a blank
// `requirePhrase` would otherwise confirm the action without typing
// anything at all.
// The COLOURS follow `variant` (the visual tier), never the friction:
// `variant="default"` is a non-destructive action and wears no danger.
```
