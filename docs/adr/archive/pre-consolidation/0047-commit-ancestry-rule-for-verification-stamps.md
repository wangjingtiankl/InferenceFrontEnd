---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0047-commit-ancestry-rule-for-verification-stamps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5f501bfdd78c97961a995692c9094255dc6b415802303c3b25c2c6cb1aebd0df
---

# Frontend ADR-0047: Commit ancestry rule for verification stamps

## Context

A body-changing commit must name the tree it verified, and a commit cannot name its own resulting SHA.

## Decision

Compare the body commit parent with verified-against; accept a later stamp containing the edit, but reject an older stamp with no later verification.

## Consequences

Amend-safe parent comparison and stamp-only follow-ups are valid; stale stamps correctly fail.

See [archived source comments](archive/source-comments/0047-commit-ancestry-rule-for-verification-stamps.md).
