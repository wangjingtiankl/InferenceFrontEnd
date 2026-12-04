---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0077-hero-gradient-contrast-and-alpha-channels.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b785b3536d0f6e4fc3e168e89a8b6cb2612c11a52565d7ed0af53e2a47d03436
---

# Frontend ADR-0077: Hero gradient contrast and alpha channels

## Context

Large gradient text needs 3:1 contrast and distinct stops in each theme; raw hex is debt and lacks modifier support.

## Decision

Use per-theme RGB channel triplets for three gradient stops through /NN modifiers.

## Consequences

Color changes require contrast and separation checks in both themes; channel form preserves guard and modifier support.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:396`

```text
/* Hero 渐变标题三档 — 每主题独立取值，保证 72px 大字 ≥3:1 且三档互不相同。
       dark  #0b0b0f 上 4.11 / 3.12 / 6.59
       light #fafafa 上 7.57 / 6.02 / 4.28
       通道三元组（非裸 hex）→ 走 /NN 透明度修饰符，不进 check:tokens 的 hex 计数。 */
```
