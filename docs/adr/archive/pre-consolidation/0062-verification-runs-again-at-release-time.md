---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0062-verification-runs-again-at-release-time.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 61d34f749c98b953f5942047b3d2e1bb7ece7ed5ee12327c853c678a70f2d539
---

# Frontend ADR-0062: Verification runs again at release time

## Context

The normal gate belongs to pre-push, which release operators may bypass or may have run long ago.

## Decision

Run verification again immediately before building a release.

## Consequences

Releases cannot rely only on earlier checks; failures stop before artifacts are produced.

See [archived source comments](archive/source-comments/0062-verification-runs-again-at-release-time.md).
