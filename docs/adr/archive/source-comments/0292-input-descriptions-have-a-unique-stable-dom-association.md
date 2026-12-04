---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0292-input-descriptions-have-a-unique-stable-dom-association.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7d40c9b2c24caf31a64e3167c19451d3cadaf1eec478f80cd8daa4d124a360ed
---

# Frontend ADR-0292: Input descriptions have a unique stable DOM association

## Context

The input component supports helper and validation copy.

## Decision

Generate an id from useId and bind aria-describedby to the description only when present.

## Consequences

Descriptions are announced reliably without dangling relationships.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/input.tsx:4`

```text
/* 输入控件 16px 字号下限 — iOS 上 <16px 的 input/select/textarea 聚焦会触发页面缩放。
   [font-size:1rem] 用 arbitrary property（utilities 层排在 text-xs 之后），调用方的 text-xs
   不再把控件压回下限之下；字号仍是 rem（html=16px）。默认不锁字体 —— 继承 body sans，
   机器值（sk-* / id / hash）调用方仍可 className="font-mono" 覆盖；人类文本字段保持 sans。 */
```
