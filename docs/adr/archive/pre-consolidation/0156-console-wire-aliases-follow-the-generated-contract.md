---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0156-console-wire-aliases-follow-the-generated-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 868d7ed6a0041d80c677254f3dd1fa01c270558d0e6c1ff2c7438160f0f2584c
---

# Frontend ADR-0156: Console wire aliases follow the generated contract

## Context

The header of src/types/api.ts.

## Decision

Alias generated schemas where a true counterpart exists, keep backend Zod as the regeneration source, and use the shared lifecycle unions.

## Consequences

Generated contract changes propagate broadly without maintaining duplicate state vocabularies.

See [archived source comments](archive/source-comments/0156-console-wire-aliases-follow-the-generated-contract.md).
