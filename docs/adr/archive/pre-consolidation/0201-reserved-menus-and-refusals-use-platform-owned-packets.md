---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0201-reserved-menus-and-refusals-use-platform-owned-packets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fca8e5bf06165333e7d1d2f5e3529b287ec12414f9550a30ce83bb8d7ced0662
---

# Frontend ADR-0201: Reserved menus and refusals use platform-owned packets

## Context

Reserved options, alternatives, refusal packets, and speech-menu absence encode the supported declaration ladder.

## Decision

Offer only rungs from the same inverse used for quoting, return complete re-sendable alternatives, render empty-menu refusal packets without client composition, send no quote for an empty menu, and discriminate speech by absent contexts.

## Consequences

The console cannot invent a sellable rung, patch a declaration incorrectly, or compose advice that contradicts the platform.

See [archived source comments](archive/source-comments/0201-reserved-menus-and-refusals-use-platform-owned-packets.md).
