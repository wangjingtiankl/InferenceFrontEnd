---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0144-refresh-is-silent-for-an-existing-session.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5d42ef77111fc3dd10d72ada5a4b8d86b50dea5c4541a5a035c99e84173b0186
---

# Frontend ADR-0144: Refresh is silent for an existing session

## Context

Auth refresh regression tests and useAuth.refresh.

## Decision

Do not set loading when a user is already loaded because AuthGate refreshes on every route change.

## Consequences

Navigation does not unmount the Layout subtree or replace the console with a full-screen spinner.

See [archived source comments](archive/source-comments/0144-refresh-is-silent-for-an-existing-session.md).
