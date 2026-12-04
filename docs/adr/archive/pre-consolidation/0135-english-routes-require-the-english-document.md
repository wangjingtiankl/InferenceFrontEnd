---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0135-english-routes-require-the-english-document.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 88c44c0d9c365f70cced8e78692d05907d1fa4f69978c435ee1a537b6d15f911
---

# Frontend ADR-0135: English routes require the English document

## Context

The nginx English-entry assertions and the separate production Caddy guard.

## Decision

Serve /en/* from en/index.html and keep both HTML documents revalidating; guard the compose nginx and production Caddy configurations independently.

## Consequences

English readers receive English tab titles and share previews instead of the Chinese shell.

See [archived source comments](archive/source-comments/0135-english-routes-require-the-english-document.md).
