---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0133-development-and-compose-proxy-parity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e583e5e25ab95945b86247b7448acf957d76bb0a2c59843eb3f811fa5a512c1
---

# Frontend ADR-0133: Development and compose proxy parity

## Context

src/edge-contract.test.ts compares nginx.conf with the Vite proxy table after real proxy and cache incidents.

## Decision

Both edges must cover exactly /api plus /health and /ready, use boundary-anchored matching, and never swallow a console page such as /api-keys; no Accept-header disambiguation is needed.

## Consequences

API requests cannot fall through to the SPA as HTML, hard navigation to pages cannot hit the backend, and development and compose behavior cannot drift.

See [archived source comments](archive/source-comments/0133-development-and-compose-proxy-parity.md).
