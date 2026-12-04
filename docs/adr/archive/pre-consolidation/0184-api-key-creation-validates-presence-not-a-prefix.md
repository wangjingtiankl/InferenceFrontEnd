---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0184-api-key-creation-validates-presence-not-a-prefix.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2ff22ffc81fc4d0bc3c5bf3adfda5eab1194e3ad276117d5e7db33ae12c4fe1a
---

# Frontend ADR-0184: API key creation validates presence, not a prefix

## Context

The one-time secret regression test and create-response dig.

## Decision

Accept any nonempty newly returned secret beyond the public keyPrefix because the sk-style prefix is backend configuration.

## Consequences

A real secret with a different configured prefix is not discarded after a successful creation.

See [archived source comments](archive/source-comments/0184-api-key-creation-validates-presence-not-a-prefix.md).
