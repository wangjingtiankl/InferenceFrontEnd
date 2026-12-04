---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0008-compose-runtime-upstream-configuration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f73a6e06947edb782e505e4df0baad0d47253386265aa5fd5f66747fbf6d22e5
---

# Frontend ADR-0008: Compose runtime upstream configuration

## Context

nginx runs in a container while the backend may be a service, host process, or external address.

## Decision

Read BACKEND_UPSTREAM at runtime, default to backend:3000, and use host.docker.internal plus the Linux host-gateway mapping for a host backend.

## Consequences

These are not Vite build variables; DNS or host-mapping errors surface as proxy failures.

See [archived source comments](archive/source-comments/0008-compose-runtime-upstream-configuration.md).
