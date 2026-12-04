---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0367-revoking-a-gateway-key-clears-the-playground-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1211e532aaefb1c782e7a722406192d0d2b0e5089376fdb646b084c57b1d49d1
---

# Frontend ADR-0367: Revoking a gateway key clears the Playground copy

## Context

KeyListSection removes an organization gateway key and then clears the locally saved Playground credential.

## Decision

Treat local revocation as part of the same security action: clear the stored API key and saved-pill state so a revoked secret cannot continue to be submitted.

## Consequences

The Playground loses its prefilled credential immediately; another valid key must be supplied. Skipping local cleanup would leave a revoked secret usable until the server rejects it.

See [archived source comments](archive/source-comments/0367-revoking-a-gateway-key-clears-the-playground-copy.md).
