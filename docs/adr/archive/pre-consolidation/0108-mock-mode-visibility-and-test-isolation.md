---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0108-mock-mode-visibility-and-test-isolation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ba94538709169be2c47a16a66fbfcad0c173afcfafc2499b15c3edac8ddb54ec
---

# Frontend ADR-0108: Mock mode visibility and test isolation

## Context

The in-process mock can intercept /api before the development proxy, and screenshots must not imply mock data came from the real platform.

## Decision

Derive the flag from the build definition, force it off during tests, and expose an unambiguous console badge when mock mode is active.

## Consequences

Developers are not misled by unchanged backend data or mock-backed screenshots, and tests cannot accidentally exercise the ambient mock flag.

See [archived source comments](archive/source-comments/0108-mock-mode-visibility-and-test-isolation.md).
