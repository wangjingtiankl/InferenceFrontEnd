---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0281-top-bar-responsive-controls-preserve-viewport-space-and-ios-focus-behavior.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 857f72df9a283b5445022fbacc264fe275632113ffe70a0d2c95ccffb080847c
---

# Frontend ADR-0281: Top-bar responsive controls preserve viewport space and iOS focus behavior

## Context

The header contains brand, org, notification, and preference controls on narrow screens.

## Decision

Use the square mark on small screens, cap caption height, allow only org select to shrink, keep native controls at 16px, and move compact preferences out of the constrained row.

## Consequences

Controls remain reachable without horizontal overflow or iOS zoom-on-focus.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/layout/TopBar.tsx:92`, `src/components/layout/TopBar.tsx:113`, `src/components/layout/TopBar.tsx:114`, `src/components/layout/TopBar.tsx:203`, `src/components/layout/TopBar.tsx:229`

```text
/* 窄屏用 1:1 mark（LogoMark 的既定用途），wordmark 151px 会把顶栏挤出视口；
                lg 叠 caption 时总高 ≤46px —— 55px 顶栏内保持标准 inset，不再顶到上边缘 */
// 唯一允许被压缩的顶栏控件：极窄屏下 select 缩到 basis 之下，其余保持 shrink-0。
// [font-size:1rem] — 原生 select <16px 聚焦会触发 iOS 页面缩放（同 ui/input 的下限约定）
/* 通知铃铛 — /notifications 页的常驻入口；NavLink 命中时自带 aria-current="page"。
                shrink-0 + 圆形定宽，与 ＋/select 同一 40px 控件行，窄屏压缩仍由 org select 承担。 */
/* 偏好开关上顶栏（同 landing 顶栏模式）：分段控件放菜单里太占块，
                compact 图标循环 + hidden sm 窄屏交给「更多」抽屉 */
```
