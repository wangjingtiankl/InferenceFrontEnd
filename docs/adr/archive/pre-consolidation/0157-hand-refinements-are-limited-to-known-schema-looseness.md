---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0157-hand-refinements-are-limited-to-known-schema-looseness.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4a2731eeeb83b4eebfc915f0d9ae40aa41873ab9496b45ba1c642e0b763f1275
---

# Frontend ADR-0157: Hand refinements are limited to known schema looseness

## Context

The type policy and divergence notes in src/types/api.ts.

## Decision

Keep a hand-written shape only where the generated schema is structurally looser than the console or omits an established wire fact, and document each divergence.

## Consequences

The console can type real wire guarantees without silently inventing fields or editing generated OpenAPI artifacts.

See [archived source comments](archive/source-comments/0157-hand-refinements-are-limited-to-known-schema-looseness.md).
