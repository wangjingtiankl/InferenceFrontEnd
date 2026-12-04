---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0115-org-scoped-query-and-mutation-mechanism.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 33b975a73417ed5eca1d7b56e2ce22be361982a0dcfde86b135d37af79d04e22
---

# Frontend ADR-0115: Org-scoped query and mutation mechanism

## Context

Organization-scoped reads and mutations repeat cache-key, enabled-state, org-injection, and polling mechanics across resource modules.

## Decision

Centralize the [domain, orgId, ...] key dialect, prefix invalidation, active-org injection, disabled/no-org behavior, and poll-until-terminal handling while leaving fetchers and state predicates with their owners.

## Consequences

Queries cannot cross tenant cache boundaries, mutations target the active org explicitly, and the helper remains acyclic and consistent with resource key factories.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/queries.ts:1`, `src/lib/queries.ts:2`, `src/lib/queries.ts:3`, `src/lib/queries.ts:4`, `src/lib/queries.ts:5`, `src/lib/queries.ts:6`, `src/lib/queries.ts:8`, `src/lib/queries.ts:9`, `src/lib/queries.ts:14`, `src/lib/queries.ts:41`, `src/lib/queries.ts:73`

```text
// Org-scoped query module — owns the mechanism every org-scoped call site used
// to repeat inline: injecting orgId into the cache key, `enabled:
// !!activeOrgId`, injecting `orgId` into apiFetch, poll-until-terminal cadence,
// and org-scoped mutations. Call sites keep writing the fetcher itself (plain
// apiFetch, same envelope peeling as before); polling predicates come from
// @/lib/states (C1), intervals from @/lib/constants.
// Imports only from @/stores/org + @tanstack/react-query (org already imports
// @/lib/api) — no import cycles.
/**
 * Cache-key contract — one dialect only. Every org-scoped key is
 * `[domain, orgId, ...leaf/params]` built by a resource-owned factory in
 * @/lib/resources/* . A factory is `(orgId) => tuple`, optionally curried over
 * params first: `modelsKeys.list` is used as-is, `modelsKeys.detail(id)`
 * returns the `(orgId) => tuple` builder. orgId sits at index 1 always, so
 * `xxxKeys.all(orgId)` = `[domain, orgId]` prefix-invalidates the whole domain
 * for that org — never another org's entries, never a sibling root left stale.
 * `orgId` is `string | null` because keys are computed before an org exists;
 * the query stays disabled until then, and a null-org prefix matches nothing.
 */
/**
 * Org-scoped useQuery. `queryKey` is a resource key factory resolving to
 * `[domain, orgId, ...]` — the org slot is fixed at index 1 by contract, so
 * invalidation goes through the same factories (`xxxKeys.all(orgId)` for the
 * whole domain, or a leaf factory for a narrower prefix). When disabled (no
 * active org, or opts.enabled false) nothing fetches; if the org is somehow
 * missing when the query runs, queryFn throws a plain Error('no active org').
 * `pollWhile` + `pollMs` replace hand-rolled refetchInterval callbacks; a bare
 * `pollMs` (no pollWhile) polls at a fixed cadence.
 */
/**
 * Org-scoped useMutation: injects the active org as the first mutationFn
 * argument (mutation body/params keep their current wire shape). If no org is
 * active the mutation throws Error('no active org') — every existing call site
 * already guards rendering on `!!activeOrgId`, so this matches today's
 * behavior. TVars defaults to void for zero-argument mutations.
 */
```
