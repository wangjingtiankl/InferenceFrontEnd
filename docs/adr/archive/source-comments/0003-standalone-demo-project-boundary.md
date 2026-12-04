---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0003-standalone-demo-project-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ecd28743439f7412fc9e2421bc35061516a7ecef343a44e050eff11bec7d211
---

# Frontend ADR-0003: Standalone demo project boundary

## Context

demo/ has its own lockfile and Remotion/Playwright dependencies, is not a root workspace package, and has a large install context.

## Decision

Exclude demo/ from the root Docker context and sever upward pnpm workspace lookup with a demo workspace marker.

## Consequences

Root production installs stay isolated; demo commands must run from demo/ and retain the marker and lockfile.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.dockerignore:7`

```text
# standalone demo-video subproject (own lockfile, not a workspace member) ~770MB
```

### `demo/pnpm-workspace.yaml:1`

```text
# demo/ is a standalone pnpm project — severs the upward workspace lookup to the main app
```
