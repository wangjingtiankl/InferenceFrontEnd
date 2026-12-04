---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10c24d98aab813cfd0227d48ec385a55962dc2050197dde737edbd4e64954ae6
---

# Frontend ADR-0495: Organization member routes distinguish caller membership from target membership

## Context

Member routes take path orgId; old seeds may lack joinedAt.

## Decision

Caller membership is checked first: caller/unknown org is 403, target missing/non-member is 404, duplicate is 409, last owner is 400. joinedAt falls back to org createdAt and list meta is a data sibling.

## Consequences

Status distinguishes caller from target failures and old seeds render valid memberships.

See [archived source comments](archive/source-comments/0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md).
