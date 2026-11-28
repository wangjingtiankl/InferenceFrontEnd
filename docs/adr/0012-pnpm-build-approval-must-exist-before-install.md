---
status: accepted
date: 2026-11-28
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
