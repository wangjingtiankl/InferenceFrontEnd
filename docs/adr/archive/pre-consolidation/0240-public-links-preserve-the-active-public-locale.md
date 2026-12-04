---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0240-public-links-preserve-the-active-public-locale.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b5f9ae3f97be9f4fe0db32f7f72b3fbc11e3e3a409ebe79547b6db90fe94c682
---

# Frontend ADR-0240: Public links preserve the active public locale

## Context

Public pages have parallel /en/* URLs, while console routes must not be localized.

## Decision

Map public targets through localizedPublicPath and pass console targets through unchanged.

## Consequences

Public navigation preserves hreflang/OG language without creating nonexistent localized console routes.

See [archived source comments](archive/source-comments/0240-public-links-preserve-the-active-public-locale.md).
