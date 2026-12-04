---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0181-referral-channel-enum-is-pinned-to-the-wire.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0eb3e0693f6c85b19a892a9a0d59dc767ac7be70d2e198344ba54c15b7745fd6
---

# Frontend ADR-0181: Referral channel enum is pinned to the wire

## Context

The hand-kept channel union is checked against the generated wire enum.

## Decision

Keep the local list only as a typed mirror and fail compilation when the backend enum changes.

## Consequences

The console cannot silently accept a retired channel or omit a newly supported one.

See [archived source comments](archive/source-comments/0181-referral-channel-enum-is-pinned-to-the-wire.md).
