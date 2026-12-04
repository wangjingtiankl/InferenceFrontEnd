---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0175-wire-wrappers-are-checked-against-openapi-key-sets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 02219e8fb6bf2456739167d2f317f5df37d9284b1a21fbcd989875d88c85a1bd
---

# Frontend ADR-0175: Wire wrappers are checked against OpenAPI key sets

## Context

src/types/wire-contract.ts defines ExactKeys, SubsetKeys, and DigsKey and explains the wrapper-rename incident.

## Decision

Declare wrappers in resource modules, fail the build on renamed or invented dug keys, permit deliberately ignored additive fields, and use key-only checks for bare-tolerant unions.

## Consequences

A backend wrapper rename cannot reach the screen as an undefined read, while intentional compatibility shapes remain expressible.

See [archived source comments](archive/source-comments/0175-wire-wrappers-are-checked-against-openapi-key-sets.md).
