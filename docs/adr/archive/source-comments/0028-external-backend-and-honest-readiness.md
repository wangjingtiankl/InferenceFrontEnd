---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0028-external-backend-and-honest-readiness.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 55d1cc5a2fd9cffe3e035ac13e079ec529b8c57b7231db52c5173ab740c24970
---

# Frontend ADR-0028: External backend and honest readiness

## Context

The backend is outside this Compose file and health should represent proxy reachability.

## Decision

Configure BACKEND_UPSTREAM and probe /ready through nginx; restore a health-conditioned dependency only if a backend service is later added.

## Consequences

Frontend health can truthfully go unhealthy with the backend; topology changes must preserve separate lifecycles.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `docker-compose.yml:26`, `docker-compose.yml:27`, `docker-compose.yml:28`, `docker-compose.yml:29`, `docker-compose.yml:30`, `docker-compose.yml:31`

```text
# backend is external — not defined in this compose. Point BACKEND_UPSTREAM at it:
#   host pnpm dev :3000  → BACKEND_UPSTREAM=host.docker.internal:3000 docker compose up
#     (Linux needs extra_hosts: ["host.docker.internal:host-gateway"]; Win/Mac built in)
#   another compose svc  → keep default backend:3000 on a shared network
# Healthcheck hits /ready through the proxy, so status honestly tracks backend
# reachability. If you do add a backend service, restore:
```
