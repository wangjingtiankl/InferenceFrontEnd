---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0017-repo-owned-stale-dev-server-cleanup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0b9502fae853f55147dac357cb791aaaba6b7b427b7ab8262ad0096c12c434c7
---

# Frontend ADR-0017: Repo-owned stale dev-server cleanup

## Context

Demo reruns need port 5173, but killing every listener could terminate unrelated work.

## Decision

Inspect command lines, kill only repository-owned listeners, and abort for unrelated processes.

## Consequences

Reruns are idempotent without claiming arbitrary listeners; ownership detection must remain conservative.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:69`, `demo/scripts/record.mjs:70`

```text
// Re-runs must not collide with a dev server left behind by a crashed run —
// kill :5173 listeners only when their command line belongs to this repo.
```
