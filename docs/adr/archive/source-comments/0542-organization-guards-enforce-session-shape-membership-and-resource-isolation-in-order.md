---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 280469a654128716003e386019d778ffcc958986c08f048b66acdb4b76aeacc1
---

# Frontend ADR-0542: Organization guards enforce session, shape, membership, and resource isolation in order

## Context

Direct test dispatch must answer like backend org guards.

## Decision

Session first: anonymous 401 before shape/membership. Query orgId wins; missing/malformed is 400; UUID hex shape precedes membership (version/variant bits deliberately ignored). Unknown/foreign membership is 403; another org resource is 404. Path guard defers anonymous to route auth, validates shape before membership, and distinguishes caller 403 from target 404.

## Consequences

Dispatch cannot bypass auth, ordering is stable, and identifiers do not leak existence.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:30`, `mock/handlers/util.ts:31`, `mock/handlers/util.ts:32`, `mock/handlers/util.ts:33`, `mock/handlers/util.ts:34`, `mock/handlers/util.ts:35`, `mock/handlers/util.ts:36`, `mock/handlers/util.ts:37`, `mock/handlers/util.ts:38`, `mock/handlers/util.ts:39`, `mock/handlers/util.ts:41`, `mock/handlers/util.ts:42`, `mock/handlers/util.ts:43`, `mock/handlers/util.ts:44`, `mock/handlers/util.ts:45`, `mock/handlers/util.ts:46`, `mock/handlers/util.ts:47`, `mock/handlers/util.ts:48`, `mock/handlers/util.ts:49`, `mock/handlers/util.ts:50`, `mock/handlers/util.ts:51`, `mock/handlers/util.ts:62`, `mock/handlers/util.ts:63`, `mock/handlers/util.ts:64`, `mock/handlers/util.ts:65`, `mock/handlers/util.ts:66`, `mock/handlers/util.ts:67`, `mock/handlers/util.ts:68`, `mock/handlers/util.ts:69`, `mock/handlers/util.ts:70`, `mock/handlers/util.ts:71`, `mock/handlers/util.ts:72`, `mock/handlers/util.ts:94`, `mock/handlers/util.ts:107`, `mock/handlers/util.ts:108`, `mock/handlers/util.ts:109`

```text
// MEMBERSHIP IS THE GATE — this mirrors the backend's org-guard, which is
// mounted at route position on EVERY declared route
// (F:/InferenceAndTrain/src/modules/org-guard/service.ts:49-51,105-108): the
// orgId resolves, the guard looks up one org_members row, and no row means
// `403 org.NOT_A_MEMBER` — fail closed, so an UNKNOWN orgId 403s too (it has
// no membership row either). No session user → the BACKEND's guard passes
// through (its step ① — the same middleware fronts webhooks and the API-key
// gateway) and the route's own `requireUser` answers 401; `resolveOrg` runs
// that 401 itself, so the order survives a handler dispatched outside the
// mock's server-level gate (see the function).
// The other half of isolation is unchanged and lives at the resource filter: a
// row that belongs to ANOTHER org, read inside an org you DO belong to, is
// still 404 (same as missing — no existence leak).
// SHAPE COMES FIRST — the guard's own step ③½
// (F:/InferenceAndTrain/src/modules/org-guard/service.ts:131-138): an org id is
// a uuid column, so a value that is not a uuid names no org BY CONSTRUCTION,
// and the boundary refuses it with `400 core.INVALID_ARGUMENT` BEFORE the
// membership lookup — a malformed orgId 400s even for an org the caller does
// belong to. The backend parses with `z.string().uuid()`; only the 8-4-4-4-12
// hex shape is checked here (the version/variant bits are not what the gate is
// about, and every mock id is v4-shaped anyway).
// A SESSION comes first, on the route, not in the guard: the backend's
// org-guard passes an unauthenticated request straight through (step ①,
// service.ts:107-111 — the guard also fronts webhooks and the API-key
// gateway, which have no session to check), and the route's own
// `requireUser` answers `401 auth.UNAUTHENTICATED` before the handler ever
// calls `getOrgId`. The mock serves that order from `mock/server.ts`, but the
// gate sits ABOVE the router — a handler dispatched directly (the test
// surface, `mock/testkit.ts`'s `call`/`callAsync`, and anything added later
// that mounts a route without the gate) would otherwise read the org's rows
// with no session at all. `resolveOrg` owns the 401 for the routes it gates,
// so the answer does not depend on who mounted them.
/** The org-guard's PATH branch — the same gate as `resolveOrg`, one level up:
 *  the backend resolves the org from the path (`param("orgId") || param("id")`,
 *  @saaskit/lib-context) and looks up ONE membership row; no row means
 *  `403 org.NOT_A_MEMBER` — fail closed, so an UNKNOWN orgId 403s too (it has
 *  no membership row either). No session user → the guard passes through and
 *  the route's own requireUser answers 401.
 *
 *  Note the two DIFFERENT facts the same wire leaf carries (the console
 *  separates them by status — see src/lib/error-taxonomy.ts):
 *    403 org.NOT_A_MEMBER — the CALLER's session is not in that org;
 *    404 org.NOT_A_MEMBER — the TARGET user is not in that org. */
// Nothing claimed on the path → nothing for the guard to say (the route's own
// Zod decides), exactly as the backend's step ③. A CLAIMED but malformed one
// is admitted by shape first — 400, before the membership 403.
```
