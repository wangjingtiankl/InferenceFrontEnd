---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0320-the-model-list-keeps-import-as-its-only-creation-path.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d7fb7e61d07c1279520c84804b53db7e839167726c72cf11cf2c8971c03ba889
---

# Frontend ADR-0320: The model list keeps import as its only creation path

## Context

Models is the canonical creation and selection surface after ADR-0045 removed direct weight upload. Empty lists need an obvious import entry, and dense identifiers must remain usable on narrow screens.

## Decision

The collapsible import panel is the only create path and opens through render-time state adjustment when the list is empty. Mobile layouts hide the identifier column because the detail page provides the full copyable id, preserving space for model meaning.

## Consequences

No upload affordance may return, an empty state must not hide the primary action, and mobile density must not make identifiers consume half the viewport or lose access to the canonical id.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Models.tsx:76`, `src/pages/Models.tsx:107`, `src/pages/Models.tsx:194`

```text
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
// 手机端隐藏 ID 列 — 截断的 mdl_*… 加复制按钮占掉近半视口，id 在详情页可复制
/* import — the only create path (ADR-0045: weights enter as ModelScope links);
            collapsible panel between header and list */
```
