---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0302-announcement-administration-is-roster-gated-and-backend-enforced.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 90e7e8b8494051d5a02349e8708e31c4d3bd610993b68556f2cfb50ad688e0bc
---

# Frontend ADR-0302: Announcement administration is roster-gated and backend-enforced

## Context

The platform announcement editor is an operator-only URL surface rather than a navigation destination. It edits scheduled and expired rows as well as live ones, and its datetime inputs use local wall-clock values while the wire uses UTC instants.

## Decision

The backend admin roster is the authorization boundary; the page exposes an explicit forbidden state to non-operators. Live-window chips are display-only derivations, never enforcement, and cleared bounds map to null rather than a fabricated instant.

## Consequences

Hiding navigation is not a security control. Timezone conversion must remain lossless, scheduling changes must continue to defer to the backend, and a non-operator must receive a comprehensible refusal rather than a redirect loop.

See [archived source comments](archive/source-comments/0302-announcement-administration-is-roster-gated-and-backend-enforced.md).
