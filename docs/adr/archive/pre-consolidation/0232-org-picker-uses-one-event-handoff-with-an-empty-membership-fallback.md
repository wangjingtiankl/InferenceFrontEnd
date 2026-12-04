---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e82168b8f82463289f76a41a2fed4fb40a748a082df8dbc6c99bc2930bd9fba4
---

# Frontend ADR-0232: Org picker uses one event handoff with an empty-membership fallback

## Context

Page empty states need to open header organization UI without coupling to its implementation.

## Decision

Broadcast ORG_PICKER_EVENT, bring the sticky header into view, and fall back to the select when a real choice exists. TopBar opens create-org directly when membership is empty, including mobile.

## Consequences

Every no-org surface has a usable path to create or select an organization.

See [archived source comments](archive/source-comments/0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md).
