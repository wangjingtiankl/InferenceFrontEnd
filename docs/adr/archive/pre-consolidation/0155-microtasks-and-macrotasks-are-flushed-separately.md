---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0155-microtasks-and-macrotasks-are-flushed-separately.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 08163da4d9c07389964c2e11d9b7bf15c5570904be0999912eac8bb9e62983e8
---

# Frontend ADR-0155: Microtasks and macrotasks are flushed separately

## Context

The shared flush and flushTask helpers wrap React act.

## Decision

Use repeated microtask rounds for query resolution and a macrotask round for TanStack work that commits after a later render or key change.

## Consequences

Async hook tests neither warn about unwrapped updates nor stop before query-driven rendering commits.

See [archived source comments](archive/source-comments/0155-microtasks-and-macrotasks-are-flushed-separately.md).
