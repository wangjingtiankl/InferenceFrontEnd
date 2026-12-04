---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0235-protected-urls-carry-truthful-validated-org-context.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 993aa59b8d0a497ac75fbad55967d5a8a05ce54b9e1de17047fa3ce57286c44f
---

# Frontend ADR-0235: Protected URLs carry truthful validated org context

## Context

The page URL and active org store must converge without pages hand-writing orgId.

## Decision

Let a member UUID deep link win, converge absent/non-member params to the active org, and block the outlet while loading or switching. Shape validation remains owned by org-id and backend enforcement remains authoritative.

## Consequences

Protected links are shareable and org-scoped queries never fire against an unvalidated tenant.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/OrgRouteGate.tsx:8`

```text
/**
 * Tenant context in the URL — the `?orgId=` search param on protected routes.
 *
 * Contract (single mechanism; pages/links never hand-write `?orgId=`):
 * - Deep link / fresh navigation with a member org in the URL wins: the store
 *   switches to it (membership validated against the `GET /orgs` list; the
 *   backend still enforces the real boundary, and it checks SHAPE before
 *   membership: a non-uuid `?orgId=` is a 400 `core.INVALID_ARGUMENT`, a legal
 *   one the session does not hold is a 403 `org.NOT_A_MEMBER`, fail-closed —
 *   the one client-side owner of that shape rule is src/lib/org-id.ts, so a
 *   stale persisted org id never reaches this URL either).
 * - A param that is absent or not a member org converges to the active org, so
 *   every protected URL carries shareable, truthful org context.
 * - Store-driven org changes (header switcher, createOrg) converge the URL —
 *   they never get reverted by a stale param, because the honor branch only
 *   fires when `location.key` actually changed (`navChanged`).
 * - While orgs are loading or a URL→store switch is pending, the gate blocks
 *   the Outlet so org-scoped queries never fire against an unvalidated org.
 */
```
