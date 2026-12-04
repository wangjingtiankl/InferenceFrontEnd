---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0321-console-404-stays-inside-the-product-context.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5666f9fed0c3ce6b787ac28beaa2718e3b2fc9b97b4fe3363ea35b4ee3f313d0
---

# Frontend ADR-0321: Console 404 stays inside the product context

## Context

Invalid or stale in-console deep links currently reach the console wildcard route rather than the public marketing site.

## Decision

The not-found surface remains inside the console shell and offers both previous-page and dashboard exits.

## Consequences

A navigation mistake must not throw an authenticated user out of the product context, and both recovery paths must remain available when history is unusable.

See [archived source comments](archive/source-comments/0321-console-404-stays-inside-the-product-context.md).
