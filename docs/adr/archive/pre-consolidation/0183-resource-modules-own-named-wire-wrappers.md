---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0183-resource-modules-own-named-wire-wrappers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d8a240d40856e77f6c012b59156ab85ee32216c1509cf73722021eefd33e3b3e
---

# Frontend ADR-0183: Resource modules own named wire wrappers

## Context

Named wrapper declarations across the assigned resource modules.

## Decision

Declare every endpoint-specific post-envelope wrapper in its resource module and assert it through src/types/wire-contract.ts instead of embedding unchecked shapes at call sites.

## Consequences

A wrapper-key rename fails at a route-naming contract line and additive siblings remain visible to the explicit dig.

See [archived source comments](archive/source-comments/0183-resource-modules-own-named-wire-wrappers.md).
