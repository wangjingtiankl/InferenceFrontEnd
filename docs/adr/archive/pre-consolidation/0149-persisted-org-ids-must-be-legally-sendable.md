---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0149-persisted-org-ids-must-be-legally-sendable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: edf7360bc25f56378efff73876e72c3c03ab546fa38e7ddb64556b17787bf9a2
---

# Frontend ADR-0149: Persisted org ids must be legally sendable

## Context

useOrg rehydration and its regression test.

## Decision

Accept only a UUID-shaped persisted activeOrgId and clear malformed legacy values before any org-scoped request; reset modules and dynamically import the store to test creation-time hydration.

## Consequences

An old org_acme-style id cannot produce a 400 before membership checks or be replayed into every request.

See [archived source comments](archive/source-comments/0149-persisted-org-ids-must-be-legally-sendable.md).
