---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0215-command-palette-searches-the-white-labelled-deployment-promise.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 12acae43174af85ea08f53f999dc673da818444c3244060fb8f38721f74308cc
---

# Frontend ADR-0215: Command palette searches the white-labelled deployment promise

## Context

Reserved deployment rows no longer expose machine identity.

## Decision

Search deployment identity and user-visible promise fields, never a retired GPU/card field.

## Consequences

The palette cannot resurrect machine details that the product surface deliberately hides.

See [archived source comments](archive/source-comments/0215-command-palette-searches-the-white-labelled-deployment-promise.md).
