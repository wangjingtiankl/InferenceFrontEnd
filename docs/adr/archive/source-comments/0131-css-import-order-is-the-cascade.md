---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0131-css-import-order-is-the-cascade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3934705e7b83daa5c756d5eb7ec7e07063e481ced0ab091314ae3351e513f895
---

# Frontend ADR-0131: CSS import order is the cascade

## Context

The ordered stylesheet imports in src/main.tsx.

## Decision

Preserve the former single-file cascade through ordered JavaScript imports rather than CSS @import aggregation.

## Consequences

Late style overrides are not hoisted ahead of the rules they are meant to override.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/main.tsx:10`, `src/main.tsx:11`

```text
// CSS 按原 index.css 顺序切分为有序 import（JS 导入序即级联序，与原单文件一致；
// 不用 @import 聚合器——它会把后置段提回文件头破坏原序）。
```
