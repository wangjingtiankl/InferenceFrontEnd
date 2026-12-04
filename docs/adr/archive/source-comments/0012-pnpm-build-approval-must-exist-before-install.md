---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0012-pnpm-build-approval-must-exist-before-install.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5bd82529923d54cbc7f4f73bb33aeb9f0946a76a67749f0cb8d4b54da2969a74
---

# Frontend ADR-0012: pnpm build approval must exist before install

## Context

pnpm 11 enforces allowBuilds during install, and the root workspace file policy approves esbuild.

## Decision

Copy pnpm-workspace.yaml into the builder before pnpm install.

## Consequences

Omitting or reordering the policy file can hard-fail Docker installs; build-script policy changes belong in that file.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `Dockerfile:4`, `Dockerfile:5`

```text
# pnpm-workspace.yaml must be present at install time: its allowBuilds
# approves esbuild's build script, and pnpm ≥11 hard-errors on ignored builds
```
