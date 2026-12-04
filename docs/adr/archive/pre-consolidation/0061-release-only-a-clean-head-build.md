---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0061-release-only-a-clean-head-build.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 01964ef527bf9df40e39fa778273312df843ab4b4b1e76d962ec3c7be4ecb1c1
---

# Frontend ADR-0061: Release only a clean HEAD build

## Context

Shipping a build that does not correspond to HEAD makes incidents hard to reproduce.

## Decision

Require a clean working tree and build current HEAD before release.

## Consequences

Uncommitted or divergent work cannot be silently shipped.

See [archived source comments](archive/source-comments/0061-release-only-a-clean-head-build.md).
