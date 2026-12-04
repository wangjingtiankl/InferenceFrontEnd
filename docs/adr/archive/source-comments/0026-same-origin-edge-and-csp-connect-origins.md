---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0026-same-origin-edge-and-csp-connect-origins.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b3bb581d4b94b9159af83efdac40f9f01c8aea6744be95b875da638695ad2b00
---

# Frontend ADR-0026: Same-origin edge and CSP connect origins

## Context

The preferred deployment proxies API and storage through one origin; split origins need explicit browser permission.

## Decision

Keep CSP_CONNECT_SRC empty for same-origin operation and add space-separated API or storage origins for cross-origin deployments.

## Consequences

Missing origins block calls/uploads; unnecessary origins weaken CSP, so runtime values must match topology.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `docker-compose.yml:6`, `docker-compose.yml:14`, `docker-compose.yml:15`

```text
# same-origin via nginx proxy to backend
# Space-separated extra connect-src origins (cross-origin API base, S3/storage
# endpoint) — set when the deployment isn't fully same-origin.
```

### `nginx.conf:12`, `nginx.conf:13`, `nginx.conf:14`

```text
# Security headers. CSP assumes same-origin API via the proxy below; cross-origin
# API or presigned-storage endpoints MUST be listed in CSP_CONNECT_SRC (space-separated
# origins), or uploads/API calls are blocked.
```
