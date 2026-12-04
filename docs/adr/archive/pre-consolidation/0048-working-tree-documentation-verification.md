---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0048-working-tree-documentation-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5ddf2839d4d4e5a3b9cf2abd68e1e7a2d8dfce87975a3ba31327f802e05189a8
---

# Frontend ADR-0048: Working-tree documentation verification

## Context

An uncommitted body edit has no commit parent yet.

## Decision

Require its verified-against stamp to name current HEAD.

## Consequences

Substantive local doc edits need a refreshed stamp or the working tree is unverified.

See [archived source comments](archive/source-comments/0048-working-tree-documentation-verification.md).
