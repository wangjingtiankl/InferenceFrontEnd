---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0182-announcements-are-platform-level-and-cta-safe.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e56a84c09df438b35f7cc45bf841fb784744340634677ed14f489eab164b90c1
---

# Frontend ADR-0182: Announcements are platform-level and CTA-safe

## Context

The announcements resource and its pure-surface tests.

## Decision

Use non-org query keys for the unauthenticated platform board, preserve PATCH absent-versus-null semantics, validate CTA paths for console and anonymous public readers, and fall back from optional English copy to required Chinese copy.

## Consequences

Announcements work for landing visitors without org context and cannot turn legacy or hand-edited rows into external redirects or dead anonymous links.

See [archived source comments](archive/source-comments/0182-announcements-are-platform-level-and-cta-safe.md).
