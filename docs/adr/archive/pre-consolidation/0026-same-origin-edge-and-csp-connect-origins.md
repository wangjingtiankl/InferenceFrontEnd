---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0026-same-origin-edge-and-csp-connect-origins.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f4f4bb3df5a4f03c34111e77831c5e1455fe1ad7499ab229a296a005005dd6f3
---

# Frontend ADR-0026: Same-origin edge and CSP connect origins

## Context

The preferred deployment proxies API and storage through one origin; split origins need explicit browser permission.

## Decision

Keep CSP_CONNECT_SRC empty for same-origin operation and add space-separated API or storage origins for cross-origin deployments.

## Consequences

Missing origins block calls/uploads; unnecessary origins weaken CSP, so runtime values must match topology.

See [archived source comments](archive/source-comments/0026-same-origin-edge-and-csp-connect-origins.md).
