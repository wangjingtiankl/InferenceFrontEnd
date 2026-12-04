---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0162-reserved-deployment-stores-the-purchased-usage-promise.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4349abf5c64745fe10124dac7add2ac5a8bdcfd86aa38c3787f728d2542d0d34
---

# Frontend ADR-0162: Reserved deployment stores the purchased usage promise

## Context

ReservedSpec in src/types/api.ts freezes the buyer declaration and platform-priced values.

## Decision

Represent token and speech arms by field presence, with no explicit kind flag and no context axis for speech.

## Consequences

The row and quote use the same arm discrimination and cannot invent a speech context requirement.

See [archived source comments](archive/source-comments/0162-reserved-deployment-stores-the-purchased-usage-promise.md).
