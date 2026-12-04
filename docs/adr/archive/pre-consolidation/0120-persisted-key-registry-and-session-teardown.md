---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0120-persisted-key-registry-and-session-teardown.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a305821559a79255946086354f89f1af26504a3376d0e4e3a865468b74c134b
---

# Frontend ADR-0120: Persisted key registry and session teardown

## Context

Tenant credentials and multipart resume state must disappear at logout or account switch, while preferences and referral UX latches must survive.

## Decision

Declare every persisted key centrally, preserve the tenant/prefs split across both storage backends, migrate legacy names and retired grant latches by version, run migration at module evaluation, and make teardown clear all tenant-bound state without touching the auth user or preferences.

## Consequences

Storage remains a versioned contract, stale tenant residue cannot cross sessions, unavailable storage does not break in-memory cleanup, and the earliest locale or theme reader sees migrated values.

See [archived source comments](archive/source-comments/0120-persisted-key-registry-and-session-teardown.md).
