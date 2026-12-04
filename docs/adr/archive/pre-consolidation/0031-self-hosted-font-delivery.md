---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0031-self-hosted-font-delivery.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 938fff08c69607c4a6c19de8037e51fa281a414b88ee7464042a0177a4b16a89
---

# Frontend ADR-0031: Self-hosted font delivery

## Context

Public pages should avoid Google Fonts runtime dependencies and work offline.

## Decision

Serve local subset woff2 files with swap and system fallbacks, without preloads or extra first-screen requests. The older 58KB/326-glyph serif figures are stale; the current declaration is 61KB/331 glyphs.

## Consequences

Asset changes must preserve coverage, swap and fallback behavior; comment metadata is descriptive, not authoritative.

See [archived source comments](archive/source-comments/0031-self-hosted-font-delivery.md).
