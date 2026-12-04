---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0465-organization-identifier-shape-and-guard-ordering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2e0535a5eec6325dfcc94cf6e032980595dacaa9e40e8075fba5d92280934e6c
---

# Frontend ADR-0465: Organization identifier shape and guard ordering

## Context

Org-scoped mock routes must preserve the backend guard boundary and must not leak foreign resources.

## Decision

Org ids are UUIDs. Validate shape before membership; anonymous protected requests are 401, malformed ids are 400, and unknown or foreign well-formed ids fail closed with 403. A foreign row reached after valid membership uses the same 404 as a missing row.

## Consequences

Clients can distinguish malformed requests from permission failures while foreign and unknown orgs remain indistinguishable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-acquisition.test.ts:73`, `mock/contract-acquisition.test.ts:74`, `mock/contract-acquisition.test.ts:93`, `mock/contract-acquisition.test.ts:176`, `mock/contract-acquisition.test.ts:177`, `mock/contract-acquisition.test.ts:178`, `mock/contract-acquisition.test.ts:184`, `mock/contract-acquisition.test.ts:185`, `mock/contract-acquisition.test.ts:190`, `mock/contract-acquisition.test.ts:191`

```text
// Claiming an org you are NOT a member of is the guard's 403 — it never
// reaches the handler, so it is not a decision.
// A non-uuid code is a contract-level 400, not a refusal decision.
// The seed's second org (the referral inviter) has no membership row for
// the demo user, and an unknown org has none either — the org-guard
// refuses both with the same 403 before the inbox is read (fail closed).
// A uuid that names nothing at all still fails closed at the membership
// query — the guard does not tell "unknown org" from "not your org".
// …while a value that is not even a uuid is refused one step earlier, by
// the guard's shape admission (src/modules/org-guard/service.ts:131-138).
```

### `mock/contract-audit.test.ts:42`, `mock/contract-audit.test.ts:43`, `mock/contract-audit.test.ts:44`, `mock/contract-audit.test.ts:45`, `mock/contract-audit.test.ts:50`, `mock/contract-audit.test.ts:51`, `mock/contract-audit.test.ts:64`, `mock/contract-audit.test.ts:65`, `mock/contract-audit.test.ts:66`

```text
// SHAPE FIRST, then membership (the backend's guard, src/modules/
// org-guard/service.ts:131-142): an org id is a uuid column, so `org_nope`
// names no org by construction and is refused as a malformed wire value —
// it never reaches the membership query.
// A UUID that simply names no org the caller belongs to has no membership
// row — so an unknown org is 403, not 404 (fail closed).
// The seed's second org (the referral inviter) has no membership row for
// the demo user — the org exists, so the guard is what hides it. The
// backend's guard answers 403 (org-guard/service.ts), so the mock does too.
```

### `mock/contract-auth.test.ts:112`, `mock/contract-auth.test.ts:113`, `mock/contract-auth.test.ts:114`, `mock/contract-auth.test.ts:121`, `mock/contract-auth.test.ts:122`, `mock/contract-auth.test.ts:123`, `mock/contract-auth.test.ts:136`, `mock/contract-auth.test.ts:137`, `mock/contract-auth.test.ts:153`, `mock/contract-auth.test.ts:154`, `mock/contract-auth.test.ts:161`, `mock/contract-auth.test.ts:162`, `mock/contract-auth.test.ts:163`, `mock/contract-auth.test.ts:164`

```text
// The demo session is not a member of that org → the guard refuses the
// claim with 403 (fail closed). It never reaches the resource, so no row
// of that org leaks.
// The demo session claims its OWN org, but names a model id that is not in
// it: the membership gate passes, the resource filter answers 404 — the
// same code a missing model gets.
// the outsider is refused BEFORE the org is read — no member list, no org
// summary, no member row leaks
// uuid-shaped so it clears the guard's SHAPE admission and reaches the
// membership query, where it fails closed exactly like the backend.
// The org id is a uuid column: `org_nosuchorg…` cannot name an org, and the
// guard's shape admission (src/modules/org-guard/service.ts:131-138) says
// so with the boundary's own verdict — even though the same caller would
// have been told 403 a uuid-shaped unknown id.
```

### `mock/contract-training.test.ts:216`, `mock/contract-training.test.ts:217`, `mock/contract-training.test.ts:218`, `mock/contract-training.test.ts:219`, `mock/contract-training.test.ts:220`

```text
// The org-guard admits `orgId` by SHAPE before it reads anything
// (z.string().uuid() → 400 core.INVALID_ARGUMENT), then by membership
// (403 org.NOT_A_MEMBER, and an unknown org fails closed to the same 403).
// The console separates the two facts by STATUS, so a mock that answered
// 403 to both would hide a client bug behind a permission message.
```

### `mock/db.ts:40`, `mock/db.ts:51`, `mock/db.ts:52`

```text
/**
 * An ORG id is minted as a uuid, not in the `01J…` shape the other entities
 * use: `orgId` is a uuid column on the wire, and the org-guard admits nothing
 * else (the backend parses `z.string().uuid()` at
 * src/modules/org-guard/service.ts:87,136; the mock mirrors it in
 * mock/handlers/util.ts). An org the console just created through
 * `POST /orgs` has to survive the very next org-scoped call — minting it in
 * the ULID-ish style would hand the client an id its own next request 400s on.
 */
// Engine without randomUUID (the mock runs in node and in the browser): a
// v4-shaped fallback, since the shape is what the guard checks.
```

### `mock/seed/identity.ts:26`, `mock/seed/identity.ts:27`, `mock/seed/identity.ts:28`, `mock/seed/identity.ts:29`, `mock/seed/identity.ts:30`, `mock/seed/identity.ts:31`

```text
// Every org here carries a UUID id: `orgId` is a uuid column on the wire and
// the org-guard admits no other shape (src/modules/org-guard/service.ts:131-138,
// mirrored in mock/handlers/util.ts) — so an id the console reads back from
// `GET /orgs` stays usable on the very next org-scoped call. The values are
// synthetic (all-1s) rather than random: the seeds and the suites below them
// are meant to be readable and stable.
```
