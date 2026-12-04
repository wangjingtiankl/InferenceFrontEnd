---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0003-standalone-demo-project-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ca33a03e310f79742bf86ab2ad16321508b33113c88617ec83aab550c7da365b
---

# Frontend ADR-0003: Standalone demo project boundary

## Context

demo/ has its own lockfile and Remotion/Playwright dependencies, is not a root workspace package, and has a large install context.

## Decision

Exclude demo/ from the root Docker context and sever upward pnpm workspace lookup with a demo workspace marker.

## Consequences

Root production installs stay isolated; demo commands must run from demo/ and retain the marker and lockfile.

See [archived source comments](archive/source-comments/0003-standalone-demo-project-boundary.md).
