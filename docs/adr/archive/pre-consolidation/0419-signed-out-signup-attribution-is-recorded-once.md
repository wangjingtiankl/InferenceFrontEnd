---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0419-signed-out-signup-attribution-is-recorded-once.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 845652822f47746d8f2ea3d1063b8d2f94efeca2c554c7e508c5bd0773231668
---

# Frontend ADR-0419: Signed-out signup attribution is recorded once

## Context

shared.tsx sends registration through the acquisition-aware signup CTA.

## Decision

Record acquisition attribution for signed-out registration, but do not retrigger referral binding for an authenticated user.

## Consequences

Referral state remains stable and navigation does not overwrite an existing user attribution.

See [archived source comments](archive/source-comments/0419-signed-out-signup-attribution-is-recorded-once.md).
