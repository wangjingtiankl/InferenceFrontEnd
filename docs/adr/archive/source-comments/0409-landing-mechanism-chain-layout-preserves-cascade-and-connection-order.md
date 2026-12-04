---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d07e7f4034de4301f542ebf930c71bfe965cbf1717bfd71bedf305c43cc663ec
---

# Frontend ADR-0409: Landing mechanism chain layout preserves cascade and connection order

## Context

mechanism.tsx positions the process chain and its visual connectors.

## Decision

Keep connector geometry in the component cascade and preserve source-to-target order instead of using absolute offsets that break at responsive sizes.

## Consequences

The chain remains legible and connected across breakpoints and translations.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/mechanism.tsx:44`, `src/pages/landing/mechanism.tsx:65`

```text
/* 链条布局 — 卡片间显式箭头表达「一条链」（标题的同一句视觉话），桌面 → 竖排 ↓。
          边框卡与相邻用例目录的发丝格区分开，打破通铺网格的连续感 */
/* 显隐归外层、动画类归内层 —— .landing-chev 的 display:inline-block 与 .hidden 同特异性但声明更晚，
                      放同一元素会盖掉 hidden，手机上 →↓ 同显 */
```
