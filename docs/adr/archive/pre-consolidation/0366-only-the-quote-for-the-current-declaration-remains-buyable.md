---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0366-only-the-quote-for-the-current-declaration-remains-buyable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ae01fc3ab81dfdf4e6b2f3d908de1cd09c1eab14364114d9041a531996b1e3d5
---

# Frontend ADR-0366: Only the quote for the current declaration remains buyable

## Context

The quote mutation retains the declaration it priced while the effective declaration can move on.

## Decision

Expose quote data only when its priced declaration matches the current model, version, arm and usage values.

## Consequences

A late or obsolete quote handle cannot be purchased for a different promise.

See [archived source comments](archive/source-comments/0366-only-the-quote-for-the-current-declaration-remains-buyable.md).
