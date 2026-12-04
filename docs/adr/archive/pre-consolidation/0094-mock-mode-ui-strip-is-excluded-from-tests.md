---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0094-mock-mode-ui-strip-is-excluded-from-tests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c07242b0b70b450f80deacfba00de588334c7df3e0f1cba791b188586969fb7b
---

# Frontend ADR-0094: Mock-mode UI strip is excluded from tests

## Context

Vitest loads .env and can inherit local VITE_MOCK=true, making test chrome appear in mock mode.

## Decision

Force the dev-only mock strip false under tests regardless of environment defaults.

## Consequences

Tests see production-like chrome; real dev mock mode remains visibly labeled.

See [archived source comments](archive/source-comments/0094-mock-mode-ui-strip-is-excluded-from-tests.md).
