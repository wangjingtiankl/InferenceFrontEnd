---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2d4ba9f117a03070b9e5fdb74eef721b01ece61a6f545ca39deca4f175b86444
---

# Frontend ADR-0488: Announcement live windows and PATCH field presence are wire contracts

## Context

Nullable bounds and partial updates cannot be inferred from truthiness.

## Decision

Live means startsAt null or <= now and endsAt null or > now. PATCH leaves absent fields untouched, clears explicit null, and rejects a present unparsable instant with 400.

## Consequences

Scheduling matches backend SQL and invalid values are not mistaken for absent fields.

See [archived source comments](archive/source-comments/0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md).
