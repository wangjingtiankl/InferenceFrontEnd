---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0017-repo-owned-stale-dev-server-cleanup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3000c29d93bb8a88cb268cc33da6b09e079425845f79c44e903e56eaac254120
---

# Frontend ADR-0017: Repo-owned stale dev-server cleanup

## Context

Demo reruns need port 5173, but killing every listener could terminate unrelated work.

## Decision

Inspect command lines, kill only repository-owned listeners, and abort for unrelated processes.

## Consequences

Reruns are idempotent without claiming arbitrary listeners; ownership detection must remain conservative.

See [archived source comments](archive/source-comments/0017-repo-owned-stale-dev-server-cleanup.md).
