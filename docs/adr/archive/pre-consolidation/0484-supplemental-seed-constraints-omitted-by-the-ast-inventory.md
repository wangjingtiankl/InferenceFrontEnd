---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 815b9bcfa24a3f18c52b4a712e9ddfedc6c9332f8ab156dedd202e1817370f6f
---

# Frontend ADR-0484: Supplemental seed constraints omitted by the AST inventory

## Context

A lexical scan found two inline comments that the TypeScript AST comment inventory does not attach to a node.

## Decision

The demo phone and email/password identity are one account so every user-scoped seed remains reachable. A training row stamped oom is non-recoverable and resume must return 409.

## Consequences

These rationales are retained even though the two source lines are outside the 805-entry inventory reconciliation.

See [archived source comments](archive/source-comments/0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md).
