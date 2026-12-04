---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0367-revoking-a-gateway-key-clears-the-playground-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 64779b02d90f3f9cc606bcfede394e8d8469c86586fa9d7dd2ceb7718b3ffe6d
---

# Frontend ADR-0367: Revoking a gateway key clears the Playground copy

## Context

KeyListSection removes an organization gateway key and then clears the locally saved Playground credential.

## Decision

Treat local revocation as part of the same security action: clear the stored API key and saved-pill state so a revoked secret cannot continue to be submitted.

## Consequences

The Playground loses its prefilled credential immediately; another valid key must be supplied. Skipping local cleanup would leave a revoked secret usable until the server rejects it.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/api-keys/KeyListSection.tsx:61`, `src/pages/api-keys/KeyListSection.tsx:62`

```text
// If the revoked key is the one stored for this org, drop the local
// slot too — otherwise Playground keeps sending a dead credential.
```
