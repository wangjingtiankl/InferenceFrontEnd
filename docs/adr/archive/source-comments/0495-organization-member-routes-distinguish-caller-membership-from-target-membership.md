---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 59e1f637bb0a8a246aa902d59a5915eace3194e82621983df26a3e7810e77174
---

# Frontend ADR-0495: Organization member routes distinguish caller membership from target membership

## Context

Member routes take path orgId; old seeds may lack joinedAt.

## Decision

Caller membership is checked first: caller/unknown org is 403, target missing/non-member is 404, duplicate is 409, last owner is 400. joinedAt falls back to org createdAt and list meta is a data sibling.

## Consequences

Status distinguishes caller from target failures and old seeds render valid memberships.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/orgs.ts:1`, `mock/handlers/core/orgs.ts:8`, `mock/handlers/core/orgs.ts:61`, `mock/handlers/core/orgs.ts:62`, `mock/handlers/core/orgs.ts:63`, `mock/handlers/core/orgs.ts:64`, `mock/handlers/core/orgs.ts:65`, `mock/handlers/core/orgs.ts:66`, `mock/handlers/core/orgs.ts:67`, `mock/handlers/core/orgs.ts:68`, `mock/handlers/core/orgs.ts:69`, `mock/handlers/core/orgs.ts:70`, `mock/handlers/core/orgs.ts:71`, `mock/handlers/core/orgs.ts:108`

```text
// Orgs + members (framework @saaskit/module-org) — orgId rides the PATH on
/** orgMemberSchema wire shape (module-org): joinedAt falls back to the org's
 * createdAt for seed rows that never recorded one. */
// ── Org members (framework @saaskit/module-org) — orgId is a PATH param on these
// routes (resolveOrg steals :orgId), so the console calls /orgs/{orgId}/members
// WITHOUT ?orgId=. TWO gates ride on this path, in this order:
//  1. the org-guard's membership gate → 403 org.NOT_A_MEMBER when the CALLER
//     is not a member of :orgId (an unknown orgId has no membership row
//     either, so it fails closed to the same 403);
//  2. the module's own row checks → USER_NOT_FOUND/NOT_A_MEMBER → 404,
//     ALREADY_MEMBER → 409, LAST_OWNER → 400.
// The 403 and the 404 NOT_A_MEMBER are DIFFERENT facts: the 403 is about the
// CALLER ("your session is not in this org"), the 404 about the TARGET user
// ("that user is not in this org"). The console separates them by status.
// module-org listMembers wraps ok({members}, {page, pageSize, total}) — meta travels
```
