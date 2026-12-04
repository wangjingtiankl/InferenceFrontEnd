---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0061-release-only-a-clean-head-build.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6ff57b60bb4bc27a3e97146b4a86daafbd628273d9c278a079850cd5aa279d71
---

# Frontend ADR-0061: Release only a clean HEAD build

## Context

Shipping a build that does not correspond to HEAD makes incidents hard to reproduce.

## Decision

Require a clean working tree and build current HEAD before release.

## Consequences

Uncommitted or divergent work cannot be silently shipped.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:125`

```text
// 1. 工作树干净 + 要发的就是 HEAD —— 发一份「不是 HEAD 的构建」是最难查的一类事故。
```
