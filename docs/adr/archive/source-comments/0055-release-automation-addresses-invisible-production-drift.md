---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0055-release-automation-addresses-invisible-production-drift.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2d5b08d7b5e2e9fd5d6340f74f8f10e31ccb70eb42ff1c70c69a653b83f9aca
---

# Frontend ADR-0055: Release automation addresses invisible production drift

## Context

Production once ran a 16-day-old console with retired claims and no reliable build identity; manual cutover bypassed repeatable verification.

## Decision

Provide one explicit, attributable release command instead of an undocumented manual sequence.

## Consequences

Future releases have a repeatable path tied to a verified build rather than an unknown latest image.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:3`, `scripts/release-console.mjs:4`, `scripts/release-console.mjs:5`, `scripts/release-console.mjs:6`

```text
// 事故形态（2026-10-25）：prod 跑的是 16 天前的控制台构建，落地页还在卖已退役的能力，
// 而外面没有任何地方能看出「线上是哪一次构建」。那次是手工切的：上传 dist、叠一层镜像、
// 打回滚 tag、换 tag、重启 caddy。手工切流没有第二次，闸门（pnpm verify）也不会
// 因为「要上线了」而跑一次 —— 于是漂移复发。
```
