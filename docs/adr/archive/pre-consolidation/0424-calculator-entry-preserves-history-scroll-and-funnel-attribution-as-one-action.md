---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0424-calculator-entry-preserves-history-scroll-and-funnel-attribution-as-one-action.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10c389f02403ab89af14042508bac009019248009263524b4ecf3e2e4932517e
---

# Frontend ADR-0424: Calculator entry preserves history, scroll, and funnel attribution as one action

## Context

shared.tsx starts the calculator flow and restores landing state after client-side navigation.

## Decision

Use router state for calculator history, remember landing scroll because lazy remount can restore against a short skeleton document, and restore/report funnel state together on the client. Server logs cannot observe this navigation.

## Consequences

Browser back behaves correctly, long landing pages reopen at the intended position, and acquisition analytics are not split across unrelated effects.

See [archived source comments](archive/source-comments/0424-calculator-entry-preserves-history-scroll-and-funnel-attribution-as-one-action.md).
