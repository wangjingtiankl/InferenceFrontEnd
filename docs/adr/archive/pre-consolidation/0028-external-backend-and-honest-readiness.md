---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0028-external-backend-and-honest-readiness.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: abbbf5a170b7cc163b3317d955601f1539bf8c2586a982dfcf03ad099c707574
---

# Frontend ADR-0028: External backend and honest readiness

## Context

The backend is outside this Compose file and health should represent proxy reachability.

## Decision

Configure BACKEND_UPSTREAM and probe /ready through nginx; restore a health-conditioned dependency only if a backend service is later added.

## Consequences

Frontend health can truthfully go unhealthy with the backend; topology changes must preserve separate lifecycles.

See [archived source comments](archive/source-comments/0028-external-backend-and-honest-readiness.md).
