---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0245-linked-rows-use-a-stretched-link-with-sibling-controls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7196552f82161be6ba58a859fdeb119feede7c4ac4f887185374a48bc72b2b30
---

# Frontend ADR-0245: Linked rows use a stretched link with sibling controls

## Context

Numbered rows need full-row navigation while retaining valid interactive descendants.

## Decision

Keep the row a div, make the title the real link, stretch its aria-hidden overlay, and elevate child controls as positioned siblings rather than nesting them in the link.

## Consequences

Every non-control pixel navigates, child controls remain clickable, and the DOM avoids interactive nesting.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/blueprint/NumberedRow.tsx:14`, `src/components/blueprint/NumberedRow.tsx:29`, `src/components/blueprint/NumberedRow.tsx:30`, `src/components/blueprint/NumberedRow.tsx:31`, `src/components/blueprint/NumberedRow.tsx:32`, `src/components/blueprint/NumberedRow.tsx:89`, `src/components/blueprint/NumberedRow.tsx:90`, `src/components/blueprint/NumberedRow.tsx:91`, `src/components/blueprint/NumberedRow.tsx:92`

```text
/**
 * NumberedRow — mono numeral 01 tabular-nums + title/desc, hover/focus states.
 * With href the row stays a <div> and the title becomes the real anchor — react-router <Link> for internal
 * paths, <a> for external — stretched over the row via an inset-0 overlay
 * (positioned relative on the row). The children band stays static (below the
 * overlay, so every non-control pixel — gaps, blank space — still navigates);
 * only interactive descendants (a/button/input/select/textarea/summary,
 * [role=button|link]) are individually elevated via `relative` so they receive
 * their own clicks. Nested controls are siblings of the row link, never
 * descendants (no interactive-inside-interactive DOM).
 * Handles default / hover / focus-visible (ring-enterprise-indigo) and
 * prefers-reduced-motion (crossfade/instant via motion-reduce).
 * Enterprise Black: bg-enterprise-surface border-enterprise-border hover:bg-enterprise-raised ring indigo.
 */
// Controls inside a linked row's children must paint above the stretched-link
// overlay to be clickable — `relative` lifts them into the positioned layer
// (later in DOM order than the overlay ⇒ on top). The wrapper stays
// unpositioned so non-control pixels fall through to the row link.
// Stretched link: title anchor is the row's real link; its aria-hidden
// overlay spans the whole row (row is `relative`), so the full row is
// clickable without wrapping children — nested controls stay valid DOM.
// Focus ring lands on the overlay (inset ring == row outline).
```
