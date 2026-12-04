---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 84e7f5995ae3e35c915609f5d6727e4ae451e90f7d1cddb61dc9cadb72381267
---

# Frontend ADR-0492: Auth system probes, registration, and refresh preserve their distinct wire contracts

## Context

System probes use bare objects, sign-up must leave the console usable, and apiFetch renews a guarded request after a 401.

## Decision

System probes return bare objects with no SaasKit envelope. Registration creates a personal organization and session cookie. Refresh rotates the session for exactly one guarded-request replay.

## Consequences

Probe consumers see the expected unwrapped shape, post-register navigation is authenticated, and transient expiry needs no manual retry.

See [archived source comments](archive/source-comments/0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md).
