---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0424-calculator-entry-preserves-history-scroll-and-funnel-attribution-as-one-action.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 31df6bc87b8d127f0cdb57c6c20a279e3ec30bae0eb6bb109eceadc5141d9d04
---

# Frontend ADR-0424: Calculator entry preserves history, scroll, and funnel attribution as one action

## Context

shared.tsx starts the calculator flow and restores landing state after client-side navigation.

## Decision

Use router state for calculator history, remember landing scroll because lazy remount can restore against a short skeleton document, and restore/report funnel state together on the client. Server logs cannot observe this navigation.

## Consequences

Browser back behaves correctly, long landing pages reopen at the intended position, and acquisition analytics are not split across unrelated effects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:108`, `src/pages/landing/shared.tsx:109`, `src/pages/landing/shared.tsx:110`, `src/pages/landing/shared.tsx:111`, `src/pages/landing/shared.tsx:114`, `src/pages/landing/shared.tsx:115`, `src/pages/landing/shared.tsx:116`, `src/pages/landing/shared.tsx:121`

```text
// 落地页 → /calculator 的入口标记（router state，随 <Link state> 进历史条目）。
// 计算器页据此把顶部的「返回落地页」做成真回退（navigate(-1)）：走 traversal 才保住
// 历史条目，走 push 就是新条目 + 页首。没有标记的来路（直链、新标签、书签）退回普通
// <Link>，保住中键新开。新增入口必须带上它 —— 漏了不会报错，只会让返回静默退化。
// 滚动交接补上 traversal 缺的那一半：'/' 是懒挂载的，同文档回退时浏览器在骨架屏那一刻
// 就复原了滚动（实测离开 4200 → 回来 942，被当时那份矮文档夹住，之后没有第二次机会），
// 所以离开时自己记一笔，Landing 重新挂载时消费一次。记丢只是回到页首，不是坏路径。
/**
 * 落地页 → /calculator 的入口点击处理器：记滚动位 + 上报这一步，两件事是一套动作、
 * 不是两个可选项 —— 只做一半不会报错，只会静默丢掉返回位置或丢掉那条漏斗计数。
 * 计数为什么必须在前端：落地页→计算器是客户端导航，不产生任何 HTTP 请求，访问日志
 * 根本看不见这一步（口径与读法见 docs/landing-calculator.md §6）。
 */
```
