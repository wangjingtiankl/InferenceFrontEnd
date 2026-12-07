---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0008-compose-runtime-upstream-configuration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d5e8c576f56898a4b3078068dd9e2a83fdff7fe10dfff9b68e5733801fbbcdf6
---

# Frontend ADR-0008: Compose runtime upstream configuration

## Context

nginx runs in a container while the backend may be a service, host process, or external address.

## Decision

Read BACKEND_UPSTREAM at runtime, default to backend:3000, and use host.docker.internal plus the Linux host-gateway mapping for a host backend.

## Consequences

These are not Vite build variables; DNS or host-mapping errors surface as proxy failures.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.env.example:26`, `.env.example:27`, `.env.example:28`

```text
# Compose runtime only (docker compose reads .env for substitution; NOT a VITE_ build var):
# backend upstream for the nginx proxy — default backend:3000. Use host.docker.internal:3000
# for a backend on the host (Linux: extra_hosts host-gateway), or a service name/IP.
```
