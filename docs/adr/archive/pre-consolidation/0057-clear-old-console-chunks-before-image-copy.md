---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0057-clear-old-console-chunks-before-image-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 65c648dc494463a82630707fca340e6ab90e23ce69f95a37448042244182f394
---

# Frontend ADR-0057: Clear old console chunks before image copy

## Context

COPY onto a previous image leaves removed files, accumulating stale chunks, image size and false mock-key grep hits.

## Decision

Run rm -rf /console/* before copying new dist into the caddy layer.

## Consequences

Each release contains only current chunks; skipping cleanup reintroduces stale code and misleading scans.

See [archived source comments](archive/source-comments/0057-clear-old-console-chunks-before-image-copy.md).
