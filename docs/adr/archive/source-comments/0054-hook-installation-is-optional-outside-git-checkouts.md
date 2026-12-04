---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0054-hook-installation-is-optional-outside-git-checkouts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6939b16799d8294b4b1482d3d24136c36357bd9a06760c610d5dd20cd8d91def
---

# Frontend ADR-0054: Hook installation is optional outside git checkouts

## Context

prepare runs in Docker builds that intentionally omit .git and git.

## Decision

Make install-hooks.mjs a successful no-op without git/a checkout while configuring hooks in normal clones.

## Consequences

Container installs do not fail for unavailable hooks; local repos still receive the pre-push gate.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/install-hooks.mjs:3`, `scripts/install-hooks.mjs:4`

```text
// No-op where git or a checkout is absent — e.g. the Docker build context,
// which doesn't copy .git and whose node:22-alpine image ships no git binary.
```
