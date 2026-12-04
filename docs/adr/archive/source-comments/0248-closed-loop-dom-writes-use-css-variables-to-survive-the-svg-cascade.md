---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c8ecd2186cc47eef482b91f6cc73012da9f5c58f0368e387de5395c1aa332520
---

# Frontend ADR-0248: Closed-loop DOM writes use CSS variables to survive the SVG cascade

## Context

Landing themes are class-driven and CSS rules override SVG presentation attributes.

## Decision

Write dynamic styles through inline custom properties, keep color mixing as expressions, and use inline styles only where they must outrank CSS.

## Consequences

Theme changes are resolved by CSS without cached RGB drift, and script values are not silently overridden.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/dom.ts:3`, `src/components/closedLoop/dom.ts:4`, `src/components/closedLoop/dom.ts:5`, `src/components/closedLoop/dom.ts:31`, `src/components/closedLoop/dom.ts:44`, `src/components/closedLoop/dom.ts:58`

```text
// 颜色不在脚本里算成 rgb，而是写成引用 CSS 变量的表达式
// （color-mix + var(...)）：落地页的主题是 class 驱动的（.light / .dark），
// 不是媒体查询驱动的，脚本缓存颜色会在换肤时失配 —— 让 CSS 自己解析才对。
/** 写内联样式（opacity 之类）。内联样式压得住 CSS 规则，表现属性压不住。 */
/** CSS 规则会盖掉 SVG 表现属性 —— 需要被脚本改的样式一律走自定义属性。
 *  这里统一写 inline style 里的 --xxx，CSS 侧用 var(--xxx, 默认值) 引用。 */
/** 两个 token 按比例混色 —— 写进自定义属性的是表达式而不是算好的颜色，
 *  换肤时颜色自己跟着变。
 *  方向跟 demo 的 mix(c1,c2,p) 一致：p=0 → c1，p=1 → c2。 */
```
