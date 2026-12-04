---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0053-token-baseline-format-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cdf8b7e65f4531f84bc8c32d5b592aa7f2e0750ffcac5f9e3526c8a393540573
---

# Frontend ADR-0053: Token baseline format compatibility

## Context

The baseline reader must tolerate flat and nested category shapes while filtering known keys.

## Decision

Normalize both layouts and ignore unrelated keys.

## Consequences

Migrations remain backward-compatible and unknown keys cannot create new debt categories.

See [archived source comments](archive/source-comments/0053-token-baseline-format-compatibility.md).
