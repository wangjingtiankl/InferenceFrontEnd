---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8fd5c3d69298c0b4b3d595af3f19fb3fc1ddcf4a3a9c04e2079024deaa14c5d5
---

# Frontend ADR-0493: API-key wire shapes and default scopes match production compatibility

## Context

Keys use query/body org scope; plaintext is returned once.

## Decision

Rows expose keyPrefix, not prefix, with null usage/revocation timestamps. Keys use sk_ and the first eight characters; absent or legacy empty scopes become **. Create returns exactly key, keyId, keyPrefix.

## Consequences

Copied mock keys work with production scope checks and plaintext remains one-time.

See [archived source comments](archive/source-comments/0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md).
