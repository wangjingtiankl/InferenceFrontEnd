---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0228-console-chrome-makes-mock-mode-and-org-reconciliation-visible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7ac291ce70493fd2acbf77c21f421149e2913dd762ffc213541cb7526d1602c0
---

# Frontend ADR-0228: Console chrome makes mock mode and org reconciliation visible

## Context

Developers need to know when requests are served in-process, and pages must not fetch before the URL org is validated.

## Decision

Mount mock before the dev proxy and show a dev-only strip. Render OrgRouteGate around the outlet before org-scoped pages.

## Consequences

Mock traffic never silently reaches a real backend, and protected pages cannot query an unvalidated org.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/Layout.tsx:132`, `src/components/Layout.tsx:258`

```text
/* MOCK 提示条 — the in-process mock answers /api/* BEFORE the dev proxy
          (mock/server.ts), so with it on nothing reaches a real backend. The
          sign used to be one line in the dev log; this says it where the
          developer is looking. Dev-only: the flag is off in a test run and in
          a build without VITE_MOCK. */
/* Org context gate — validates/reconciles ?orgId= before pages fetch */
```
