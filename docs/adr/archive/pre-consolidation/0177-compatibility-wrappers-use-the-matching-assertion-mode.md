---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0177-compatibility-wrappers-use-the-matching-assertion-mode.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ba440eaf166017aec8fb498be4c2a537dfe37a06dc3d4cb14829b03f8c1c2daf
---

# Frontend ADR-0177: Compatibility wrappers use the matching assertion mode

## Context

Sizing bare-response tolerance and notification envelope shapes in src/types/wire-contract.ts.

## Decision

Use DigsKey where the whole body is an accepted fallback, compare notification routes against the spec data payload, and still exact-check dug payloads.

## Consequences

Compatibility does not weaken checks on the fields the console actually reads.

See [archived source comments](archive/source-comments/0177-compatibility-wrappers-use-the-matching-assertion-mode.md).
