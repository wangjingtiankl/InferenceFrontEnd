---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0097-console-navigation-target-allowlist.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ca0a74b30035d3ed3e27daa6fd037a5864d261dab6b6dbb5240c3fbcc5ccb396
---

# Frontend ADR-0097: Console navigation target allowlist

## Context

Backend-authored notification and announcement links become rendered console hrefs, including links rendered before authentication.

## Decision

Accept only safe console-relative paths and apply a narrower public-page gate to pre-auth announcements while preserving /en public links.

## Consequences

Absolute, protocol-relative, backslash, whitespace, and control-character targets are rejected; anonymous readers are not sent into authenticated dead ends.

See [archived source comments](archive/source-comments/0097-console-navigation-target-allowlist.md).
