---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f1672a2ecd250705daf9197c1dd3771a10f5308b1e72472b18acc20f42d466ce
---

# Frontend ADR-0512: Project charge-line refs and white-label exports preserve tenant boundaries

## Context

Line items and client documents must not expose org internals or cross-project data.

## Decision

Mock ref keys resolve more often than production hashed keys, but footing/labels/categories are exact; this is bounded cosmetic divergence. White-label markdown omits orgId/platform internals, refs must share the project, and versions carry no attribution.

## Consequences

Clients get readable documents without foreign data; easier mock refs are not a production guarantee.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/projects.ts:236`, `mock/handlers/mlops/projects.ts:237`, `mock/handlers/mlops/projects.ts:238`, `mock/handlers/mlops/projects.ts:239`, `mock/handlers/mlops/projects.ts:240`, `mock/handlers/mlops/projects.ts:252`, `mock/handlers/mlops/projects.ts:253`, `mock/handlers/mlops/projects.ts:323`, `mock/handlers/mlops/projects.ts:350`, `mock/handlers/mlops/projects.ts:391`, `mock/handlers/mlops/projects.ts:392`

```text
// gh #199 slice B1 — row-level charge lines behind the rollup. The mock's
// minted keys carry the ref (`proj-usage:{meter}:{refId}`,
// `reserved-purchase:{dep}`), so refId resolves MORE often than the real
// backend's hashed `reserved-endpoint:{digest}` purchase key — a cosmetic
// divergence noted in mock/README; footing/labels/categories are exact.
// The white-label reconciliation markdown — same construction rule as the
// delivery export (no orgId; what the studio hands its client).
// Resolve every ref; an entity stamped to a DIFFERENT project refuses.
// versions carry no project attribution themselves
// White-label markdown handover — no orgId, no platform internals; the
// doc the studio's end client reads.
```
