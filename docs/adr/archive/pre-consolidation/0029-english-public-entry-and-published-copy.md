---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0029-english-public-entry-and-published-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a5ab9a7b181057c8565ca6422a08ac5c94a6076b1c3fd5ee6d10a640d687bebc
---

# Frontend ADR-0029: English public entry and published copy

## Context

English routes need their own document for forced locale, hreflang and OG metadata, while dev/preview otherwise fall back to Chinese.

## Decision

Build en/index.html as a second input, rewrite extensionless /en documents in Vite and nginx, share the SPA bundle, and keep published copy and brand cards aligned.

## Consequences

Route changes require Vite, nginx, locale routing and metadata to move together; extensioned assets stay outside the fallback.

See [archived source comments](archive/source-comments/0029-english-public-entry-and-published-copy.md).
