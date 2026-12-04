---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0059-production-flags-are-centralized-in-release-code.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 01a163b014e5820fb5ed11af0f9ce5b50f666431873b55f6ae54236b15ebbf8c
---

# Frontend ADR-0059: Production flags are centralized in release code

## Context

Ad hoc CLI production flags are easy to forget and create unreviewed drift.

## Decision

Keep the prod build flag list in source-controlled release code.

## Consequences

Every production flag has an owner; one-off overrides should not become de facto configuration.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:36`, `scripts/release-console.mjs:37`

```text
// prod 控制台的构建开关就是这份清单 —— 想改线上控制台的样子，改这里并提交，
// 别在命令行上临时敲（敲完就没人记得了，漂移就是这么来的）。
```
