---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 02f5943fbec9b2982982ea503366a8f2a44f8d5711e98223f561631dd4501996
---

# Frontend ADR-0369: Gateway key shape and masking do not assume a fixed platform prefix

## Context

The API-key field, gateway-key list, and their tests validate and render keys whose prefix is controlled by backend configuration.

## Decision

Validate a trimmed key by a conservative length and alphabet floor, not a hardcoded platform prefix. Mask using the actual delimiter and prefix so a public eight-character key prefix is not mistaken for a secret.

## Consequences

Production prefixes may change without frontend edits, malformed short values remain rejected, and copied/masked UI never guesses key structure.

See [archived source comments](archive/source-comments/0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md).
