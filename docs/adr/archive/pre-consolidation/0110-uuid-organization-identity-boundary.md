---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0110-uuid-organization-identity-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fd6df0387165af4788d6f3c18e61107e8abce80cc5f2a9cf56880382448e4c22
---

# Frontend ADR-0110: UUID organization identity boundary

## Context

The backend validates organization UUID shape before membership, while stale persisted IDs can otherwise be replayed into calls and telemetry.

## Decision

Use one UUID-shape predicate across store rehydration, telemetry, and mock admission, and never send an org id that cannot be answered.

## Consequences

Malformed ids fail before network use, foreign-org and stale-session cases remain distinguishable, and mock behavior matches production admission rules.

See [archived source comments](archive/source-comments/0110-uuid-organization-identity-boundary.md).
