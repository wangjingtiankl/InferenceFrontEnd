---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0130-public-admin-and-not-found-route-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d7633fa73f5944d21bc5db3a4682145bb97782c35055ccec29c63a481f377874
---

# Frontend ADR-0130: Public, admin, and not-found route boundaries

## Context

English public routes, the operator announcement route, and the console catch-all in src/App.tsx.

## Decision

Reuse public components under /en/* with the English HTML entry; keep admin routes out of the navigation manifest and rely on the backend guard; render unknown console routes inside the authenticated layout.

## Consequences

English document heads stay correct, operator navigation stays hidden without weakening authorization, and authenticated 404s retain console context.

See [archived source comments](archive/source-comments/0130-public-admin-and-not-found-route-boundaries.md).
