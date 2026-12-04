---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0063-dry-run-and-apply-share-one-cutover-implementation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 26d87cc2514bbe30a563a9cadaede22bc630df57056d75702a7ff593aa83e7d4
---

# Frontend ADR-0063: Dry run and apply share one cutover implementation

## Context

A duplicated apply path previously omitted --no-deps and could restart backend dependencies.

## Decision

Use the same cut() implementation for printed plans and real execution.

## Consequences

Preview cannot diverge from execution; safety fixes apply to both modes in one place.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:199`, `scripts/release-console.mjs:200`, `scripts/release-console.mjs:201`

```text
// 5. 上传 → 6. 叠镜像 → 7. 打回滚 tag → 8. 换 tag 并重启 caddy。
//    真切走**同一条** cut()（dry run 打印的就是它）—— 切换只有一份实现。上一版这里
//    抄了一份，抄漏了 `--no-deps`：真切时会把依赖一起拉起来，后端容器可能顺手重建。
```
