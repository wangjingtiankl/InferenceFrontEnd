---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0083-native-control-theming-and-clipping-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 26fe7caeea3afb142eaf656fba5dc32ff988cfb3aace8a6be66b942fc50c9240
---

# Frontend ADR-0083: Native control theming and clipping contract

## Context

Native select/file controls clash with themes and intrinsic line boxes can clip at the shared input height.

## Decision

Use appearance:none and token gradients for select arrows, theme file-selector-button surfaces, and tune line height to Input h-10/py-2.

## Consequences

Input sizing or token changes require rechecking native control clipping and contrast.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:203`, `src/styles/late.css:216`, `src/styles/late.css:230`

```text
/* 原生 select 统一箭头 — 浅色主题下黑色系统 V 形与定制控件断裂；
   appearance:none + conic-gradient 三角（颜色走 token，深浅主题自动跟随） */
/* 原生 file input 主题化 — 「选择文件/未选择任何文件」原生灰白控件在深浅主题都突兀；
   ::file-selector-button 按 enterprise token 上 surface/hairline/control 圆角 */
/* 压住行高 — 适配 Input h-10/py-2 的 ~22px 内容盒，防原生按钮被裁切 */
```
