---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0257-reduced-motion-freezes-after-the-three-numbers-reach-home.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fb5b5940c18b101d38f4716952ef881f62912ae8a25ae3da260a91925e862899
---

# Frontend ADR-0257: Reduced motion freezes after the three numbers reach home

## Context

The static fallback must communicate the completed loop rather than an arbitrary frame.

## Decision

Render just after the final number lands, with the gate flipped and the prior-online row visible.

## Consequences

Reduced-motion users still receive the figure’s complete conclusion.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:314`

```text
/* 静态降级：给「三个数到家」的定格 —— 这是整支动画的落点。
       停在最后一个数落地之后一点：闸门已翻到背面、三个数已进卡、
       「上一轮线上」那一行已经亮起来。 */
```
