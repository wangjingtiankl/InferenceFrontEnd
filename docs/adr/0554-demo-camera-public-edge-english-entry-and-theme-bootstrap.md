---
status: accepted
date: 2026-12-04
consolidates:
  - "0025"
  - "0026"
  - "0027"
  - "0028"
  - "0029"
  - "0030"
---

# Frontend ADR-0554: Demo camera, public edge, English entry, and theme bootstrap

## Context

This domain record consolidates ADR-0025 through ADR-0030. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0025 — Interior-anchor demo camera push-in.** Scale 3-10% toward the focus, settle, return to 1x, and use interior anchors to avoid edge clamping.
- **ADR-0026 — Same-origin edge and CSP connect origins.** Keep CSP_CONNECT_SRC empty for same-origin operation and add space-separated API or storage origins for cross-origin deployments.
- **ADR-0027 — IPv4 loopback for container health checks.** Use 127.0.0.1 for the local health check.
- **ADR-0028 — External backend and honest readiness.** Configure BACKEND_UPSTREAM and probe /ready through nginx; restore a health-conditioned dependency only if a backend service is later added.
- **ADR-0029 — English public entry and published copy.** Build en/index.html as a second input, rewrite extensionless /en documents in Vite and nginx, share the SPA bundle, and keep published copy and brand cards aligned.
- **ADR-0030 — First-paint theme bootstrap and legacy key compatibility.** Load /theme-init.js as a classic head script, duplicate the registry key literally, and honor the legacy key until in-app migration.

## Consequences

- **ADR-0025:** Edge focus rectangles or curve changes can expose empty frame area and require revisiting anchors.
- **ADR-0026:** Missing origins block calls/uploads; unnecessary origins weaken CSP, so runtime values must match topology.
- **ADR-0027:** A localhost check can fail despite healthy nginx; address-family changes require updating it.
- **ADR-0028:** Frontend health can truthfully go unhealthy with the backend; topology changes must preserve separate lifecycles.
- **ADR-0029:** Route changes require Vite, nginx, locale routing and metadata to move together; extensioned assets stay outside the fallback.
- **ADR-0030:** Key changes require updating this standalone script; inlining would violate the current CSP.

