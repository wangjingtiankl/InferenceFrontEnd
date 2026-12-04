---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0228-console-chrome-makes-mock-mode-and-org-reconciliation-visible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3162f19e50a23bede3805ee7673518c0856c7cca9ef603d712d02ed1c78b1437
---

# Frontend ADR-0228: Console chrome makes mock mode and org reconciliation visible

## Context

Developers need to know when requests are served in-process, and pages must not fetch before the URL org is validated.

## Decision

Mount mock before the dev proxy and show a dev-only strip. Render OrgRouteGate around the outlet before org-scoped pages.

## Consequences

Mock traffic never silently reaches a real backend, and protected pages cannot query an unvalidated org.

See [archived source comments](archive/source-comments/0228-console-chrome-makes-mock-mode-and-org-reconciliation-visible.md).
