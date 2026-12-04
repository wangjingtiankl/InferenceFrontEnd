---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0056-release-dry-run-is-the-safe-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4a9687737e44c664a29e11d6646419b322565c4af293848a2a721dcea282aac5
---

# Frontend ADR-0056: Release dry run is the safe default

## Context

Release operations mutate production through upload, image, tag and restart steps.

## Decision

Print exact operations by default and require --apply for real mutation.

## Consequences

Operators can review first; printed plans must stay faithful to apply behavior.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:8`, `scripts/release-console.mjs:9`, `scripts/release-console.mjs:10`

```text
// 这个脚本把那次手工流程固化成一条命令：闸门 → 构建 → 查身份 → 上传 → 叠镜像 →
// 打回滚 tag → 换 tag → 重启 caddy → 线上核验。**默认只打印命令（dry run）**，加
// `--apply` 才真的动 prod。
```
