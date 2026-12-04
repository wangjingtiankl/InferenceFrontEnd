---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0056-release-dry-run-is-the-safe-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 069814073b2d807b56d1b278dd92d806cbc1715fa35a17c5f532dd729101e71f
---

# Frontend ADR-0056: Release dry run is the safe default

## Context

Release operations mutate production through upload, image, tag and restart steps.

## Decision

Print exact operations by default and require --apply for real mutation.

## Consequences

Operators can review first; printed plans must stay faithful to apply behavior.

See [archived source comments](archive/source-comments/0056-release-dry-run-is-the-safe-default.md).
