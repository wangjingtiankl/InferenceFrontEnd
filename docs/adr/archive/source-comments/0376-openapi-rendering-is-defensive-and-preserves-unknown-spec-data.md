---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0376-openapi-rendering-is-defensive-and-preserves-unknown-spec-data.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 21b61583984d558137cec7a9fc242878c671b54500c80cf8bd99c6e2dc8b259e
---

# Frontend ADR-0376: OpenAPI rendering is defensive and preserves unknown spec data

## Context

spec.ts resolves local references and renders schema nodes for the docs explorer.

## Decision

Fall back to the original node for missing targets and unresolved references, and preserve unknown tags as raw spec content rather than dropping them.

## Consequences

New or malformed backend schema additions do not crash the docs page and retain information for diagnosis.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/docs/spec.ts:2`, `src/pages/docs/spec.ts:88`, `src/pages/docs/spec.ts:171`

```text
// 与端点参考的标签/徽变映射 —— 公共规范字段瘦弱，全部防御式渲染，缺席字段不渲染。
/**
 * 解析 `#/components/(schemas|parameters|responses)/X` 本地引用；解不动
 * （外部 ref / 缺失目标）时返回节点本身 —— 字段照常渲染，$ref 名就是类型名。
 */
/** 已知 tag 的组名键；未知 tag 原样显示（规范数据）。 */
```
