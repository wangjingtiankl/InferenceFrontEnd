---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0245-linked-rows-use-a-stretched-link-with-sibling-controls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 20c0f8d24207c9da439b044a8af3e5a0b3098b7d7122d5503e2bca233652cddb
---

# Frontend ADR-0245: Linked rows use a stretched link with sibling controls

## Context

Numbered rows need full-row navigation while retaining valid interactive descendants.

## Decision

Keep the row a div, make the title the real link, stretch its aria-hidden overlay, and elevate child controls as positioned siblings rather than nesting them in the link.

## Consequences

Every non-control pixel navigates, child controls remain clickable, and the DOM avoids interactive nesting.

See [archived source comments](archive/source-comments/0245-linked-rows-use-a-stretched-link-with-sibling-controls.md).
