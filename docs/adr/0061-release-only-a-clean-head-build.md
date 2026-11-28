---
status: accepted
date: 2026-11-28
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
