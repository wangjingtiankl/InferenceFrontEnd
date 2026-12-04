---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0086-single-blueprint-paper-texture-and-masking.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0cb8db14519f9bb142efc61a5b2370dd694b33156cced5cc89ca1fcdc3fa1dd8
---

# Frontend ADR-0086: Single blueprint paper texture and masking

## Context

Multiple textures read as unrelated surfaces and abrupt masks connect adjacent paper sections.

## Decision

Use one 44px indigo grid, symmetric entry/exit masks with hero bottom fade, and grain between navigation and content.

## Consequences

New transparent sections reuse the treatment; extra textures or z-order changes break continuity and legibility.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:324`, `src/styles/late.css:342`, `src/styles/late.css:369`

```text
/* 制图坐标纸 — 全页唯一的底纸：44px indigo 铅线网格，暗浅同参数（0.12/0.09）。
   底纸规则：透明底分节一律铺它（hero / 01 sovereignty / 04 pricing / 收尾 closing），不再有第二种环境纹理；
   对称渐隐——入/出场各淡出一条无网带的谷，相邻纸节之间也不连片。
   分节有 isolate，负 z 不出块。 */
/* hero 变体 — 覆盖为底部强渐隐（首屏坐标纸托完内容即收，不顶进下一节）；扫入动画仍随元素 */
/* 纸纹 — 全页极淡去饱和噪点（feTurbulence data-URI），给 hairline 一点物理介质感；
   z 压在 nav(z-40)/rail(z-30) 之下、内容之上 */
```
