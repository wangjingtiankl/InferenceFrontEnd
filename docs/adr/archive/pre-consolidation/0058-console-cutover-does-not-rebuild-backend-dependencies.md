---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0058-console-cutover-does-not-rebuild-backend-dependencies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e491867534dec769414e7aac15aaa365dda6e946efb81cca0e798861f7ad9e1a
---

# Frontend ADR-0058: Console cutover does not rebuild backend dependencies

## Context

A console release should not restart/rebuild the backend, environment or Caddy configuration.

## Decision

Recreate only caddy with docker compose up -d --no-deps caddy and leave backend images/config, remote .env and Caddyfile unchanged.

## Consequences

Blast radius stays on console artifacts; omitted --no-deps can unexpectedly restart dependencies.

See [archived source comments](archive/source-comments/0058-console-cutover-does-not-rebuild-backend-dependencies.md).
