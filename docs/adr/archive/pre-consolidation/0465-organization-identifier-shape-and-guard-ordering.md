---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0465-organization-identifier-shape-and-guard-ordering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e8fddd4c15e20dd014c962a1125d87937f51aba271f1cf08b80887dfbd30f63b
---

# Frontend ADR-0465: Organization identifier shape and guard ordering

## Context

Org-scoped mock routes must preserve the backend guard boundary and must not leak foreign resources.

## Decision

Org ids are UUIDs. Validate shape before membership; anonymous protected requests are 401, malformed ids are 400, and unknown or foreign well-formed ids fail closed with 403. A foreign row reached after valid membership uses the same 404 as a missing row.

## Consequences

Clients can distinguish malformed requests from permission failures while foreign and unknown orgs remain indistinguishable.

See [archived source comments](archive/source-comments/0465-organization-identifier-shape-and-guard-ordering.md).
