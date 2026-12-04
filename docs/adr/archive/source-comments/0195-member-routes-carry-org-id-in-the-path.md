---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0195-member-routes-carry-org-id-in-the-path.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e43db07550ab01fdac881757b57f1f8a8583f92c4cbbfc51fd14a7266422bbe8
---

# Frontend ADR-0195: Member routes carry org id in the path

## Context

Framework org-member routes differ from ordinary product resources.

## Decision

Interpolate orgId into /orgs/:orgId paths because resolveOrg path middleware owns those parameters; do not pass the apiFetch orgId query option.

## Consequences

Member requests match the framework router instead of sending an ignored or duplicate org selector.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/members.ts:2`, `src/lib/resources/members.ts:3`, `src/lib/resources/members.ts:4`

```text
// Unlike every product module, these routes carry orgId in the PATH (/orgs/:orgId/…)
// — resolveOrg is mounted as a path-pattern middleware on /orgs/* and steals :id/:orgId
// params, so apiFetch's `orgId` query option is NOT used here; fetchers interpolate.
```
