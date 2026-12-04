---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0013-prepare-hook-installation-is-a-docker-no-op.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6c16dbb9d2d192ae8150d5a07fc867bfb44d2653be8d20977e41766bbcc704d1
---

# Frontend ADR-0013: Prepare hook installation is a Docker no-op

## Context

pnpm runs prepare during install, but Docker has no .git context and the Alpine builder has no git binary.

## Decision

Keep scripts/install-hooks.mjs present and exit successfully when git or a checkout is unavailable.

## Consequences

Docker installs do not fail for an unavailable hook mechanism; normal clones still configure .githooks.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `Dockerfile:7`, `Dockerfile:8`

```text
# prepare script target — runs during install; must exist in the image (it
# no-ops here: no .git in context, no git binary in alpine)
```
