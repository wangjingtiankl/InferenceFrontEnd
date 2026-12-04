---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0549-documentation-is-governed-by-scope-freshness-and-budget-guards.md
source-status: accepted
source-date: 2026-12-04
source-body-sha256: ebe6366c1ecf7b94c96ecde52048de1e7611e2e6dcb1b71c87766ac060be37f0
---

# Frontend ADR-0549: Documentation is governed by scope, freshness, and budget guards

## Context

The repository had useful decision records and runbooks, but also code-mirroring reference files, point-in-time briefs in active paths, and ADRs that primarily preserved source comments. The existing documentation checker scanned only the root, `docs/` top level, and `mock/` top level, so `docs/agents/` and `docs/adr/` could rot without enforcement.

Documentation cannot prove semantic correctness by itself. It can, however, prove that current documents are indexed, linked, owned, within budget, and re-verified when the code they depend on changes.

## Decision

Code, types, and tests own implementation facts. Current documentation owns non-derivable intent, constraints, contract semantics, and runbooks. ADRs own decision history. Point-in-time material belongs under `docs/archive/` or `docs/adr/archive/`.

`scripts/check-docs.mjs` recursively checks active documentation, validates frontmatter, compares declared `watch-paths` with git changes, enforces per-type budgets, checks scoped-guide and ADR indexes, and validates ADR status and replacement links. The ADR index is generated from filenames, titles, and status by `scripts/generate-adr-index.mjs`; the checker validates that generated artifact instead of a hand-maintained table. ADR source-comment appendices are not valid active ADR content.

For an uncommitted change set, a document whose watched paths changed in the same working tree may set `verified-worktree: true` while `verified-against` names current HEAD. This is an explicit local re-verification attestation; it stops applying as soon as HEAD moves.

The guard runs in report mode until the existing corpus is triaged. Strict mode is enabled only after code mirrors, duplicate ADRs, source appendices, and point-in-time active documents have been removed or archived. `scripts/archive-adr-source-comments.mjs` performs the source-appendix migration deterministically, preserving each original body and a SHA-256 manifest under `docs/adr/archive/source-comments/`.

## Consequences

- Code changes can fail documentation verification even when the document body was not edited.
- Missing owners, triggers, indexes, and replacements are visible in CI.
- Documentation growth must retire old prose, archive history, or move code-derived facts into generators and tests.
- Historical material remains recoverable without being treated as current truth.
