---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0141-document-head-copy-exactly-mirrors-visible-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ec63198f221b6ebef657fc69ba3c68d32464fb84f235ca5b2c50e92dd19b4471
---

# Frontend ADR-0141: Document-head copy exactly mirrors visible copy

## Context

Locale tests pin subtitle and hero copies into HTML and Open Graph assets.

## Decision

Require exact subtitle and hero-title equality across the page, document head, and OG card, ignoring only the documented whitespace differences.

## Consequences

Search results and share cards cannot keep an obsolete headline after the visible landing page changes.

See [archived source comments](archive/source-comments/0141-document-head-copy-exactly-mirrors-visible-copy.md).
