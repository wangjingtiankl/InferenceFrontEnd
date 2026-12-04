---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0227-mobile-navigation-is-manifest-derived-with-explicit-layering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1488e04c9c6e5714581531b2f6d47ea2cbfcbb90ed19838a255069d12a13a341
---

# Frontend ADR-0227: Mobile navigation is manifest-derived with explicit layering

## Context

The bottom bar overflows on narrow screens and moves less important destinations into More.

## Decision

Derive overflow from nav.ts and test coverage. Preserve active indication above the scrim, anchor the edge fade to localized More, and keep theme/language controls reachable.

## Consequences

Every route remains reachable, the current location stays legible, and localization does not break layering.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/Layout.tsx:83`, `src/components/Layout.tsx:86`, `src/components/Layout.tsx:276`, `src/components/Layout.tsx:290`, `src/components/Layout.tsx:303`, `src/components/Layout.tsx:362`

```text
// 底部栏放不下的入口收进“更多” — 集合由 nav.ts manifest 派生，nav.test.ts 断言全覆盖。
// 当前页收进“更多”时底栏仍要给归属指示 — 与 NavLink 默认前缀段匹配规则一致。
/* 抽屉遮罩 — DOM 序在内容条之前，压暗页面但垫在底栏/抽屉之下；点击冒泡到
            document 的 outside-down 处理器关闭抽屉（同 dropdown-menu 机制） */
// relative z-10 — 滚到右端淡出遮罩下的 active 项仍压在 scrim 之上，保持清晰可读
/* 滚动边缘淡出：贴在「更多」按钮左缘（right-full 跟随其本地化宽度），
                  只盖滚动区尾部 pr-8 留白，不再压住任何导航项 */
/* 主题/语言在手机上进“更多”菜单 — 头部放不下，但移动端不能没有切换入口。 */
```
