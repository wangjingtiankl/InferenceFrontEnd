---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0174-api-key-wire-shape-preserves-the-one-time-secret.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bc9d80edc59e0e91b28b4ea16e78e8b9bcc46d2d5c1293f09e4f9077ed97393c
---

# Frontend ADR-0174: API key wire shape preserves the one-time secret

## Context

Framework API key types mirror the vendored module.

## Decision

Use keyPrefix rather than a prefix alias and return exactly key, keyId, and keyPrefix on creation.

## Consequences

The one-time plaintext secret is not confused with the display prefix or an invented response field.

See [archived source comments](archive/source-comments/0174-api-key-wire-shape-preserves-the-one-time-secret.md).
