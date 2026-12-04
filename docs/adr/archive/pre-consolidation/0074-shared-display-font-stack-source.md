---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0074-shared-display-font-stack-source.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 592c9c3517ae5d02bb0fc12ff136069dc37f35dda13c043b4f0297730fbcdc01
---

# Frontend ADR-0074: Shared display font stack source

## Context

Tailwind and inline landing styles need the same display stack without duplicate copies.

## Decision

Define --font-head once and have Tailwind font-head and landing HEAD_FONT reference it, with explicit CJK fallback after Geist.

## Consequences

Stack changes happen in one place; duplication would allow drift and mixed glyphs.

See [archived source comments](archive/source-comments/0074-shared-display-font-stack-source.md).
