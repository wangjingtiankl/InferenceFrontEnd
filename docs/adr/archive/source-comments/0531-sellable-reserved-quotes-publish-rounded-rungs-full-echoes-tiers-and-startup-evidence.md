---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0531-sellable-reserved-quotes-publish-rounded-rungs-full-echoes-tiers-and-startup-evidence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a0dc724e06a7a0560c5a7cc672df85a8aaf1d1f0a88f0f2b97c37719186e9488
---

# Frontend ADR-0531: Sellable reserved quotes publish rounded rungs, full echoes, tiers, and startup evidence

## Context

A sellable quote must describe exactly what is billed and delivered.

## Decision

Declarations round up to sold rungs; echo carries full priced model/version/declaration. Four all-inclusive tiers run day/week/month/quarter and are available without warm-up. Startup class/window have no machine or ready time because quote has no anchor.

## Consequences

Preview and billing share the rounded promise and UI invents no ready timestamp.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reserved.ts:110`, `mock/handlers/registry/reserved.ts:111`, `mock/handlers/registry/reserved.ts:112`, `mock/handlers/registry/reserved.ts:124`, `mock/handlers/registry/reserved.ts:125`, `mock/handlers/registry/reserved.ts:142`, `mock/handlers/registry/reserved.ts:143`, `mock/handlers/registry/reserved.ts:144`, `mock/handlers/registry/reserved.ts:162`, `mock/handlers/registry/reserved.ts:163`, `mock/handlers/registry/reserved.ts:164`

```text
// Sellable: the LADDER RUNGS are the promise — a declared 100 tok/s is
// sold as the 128 rung (a declared 1.5× as the 2× RTF rung), and the
// echo carries the rungs, not the input.
// The echo is the full declaration the platform priced — the model and
// the version travel with the raised rungs.
// The four package tiers, day → week → month → quarter. The platform
// publishes no warm-up state: every tier it priced reads `available`
// (ADR-0060 retired the day-tier warm-up precondition).
// ADR-0082 decisions 7/8 — the first load's class and the version band's
// measured window. Neither names a machine; the quote has no anchor
// instant, so the mock publishes no ready time either.
```
