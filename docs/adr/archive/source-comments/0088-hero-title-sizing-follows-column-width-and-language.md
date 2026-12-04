---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0088-hero-title-sizing-follows-column-width-and-language.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b16b251148f942ede7472ffc2d196b0c0ab7be4980d60180e91414aa966de011
---

# Frontend ADR-0088: Hero title sizing follows column width and language

## Context

Viewport sizing diverged from the hero column at large breakpoints, and English needs separate line-length calibration. The commented 11.43cqi English value is stale; code uses 11.2cqi.

## Decision

Use an inline-size container and --hero-cqi knob, 13.61cqi for large Chinese, and 11.2cqi plus a separate lead multiplier for English.

## Consequences

Grid, copy or language changes require rechecking wrapping in both languages.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:377`, `src/styles/late.css:387`

```text
/* — hero 标题随栏宽缩放（容器查询）——
   标题字号原为 clamp(38px, 9vw, 72px) / clamp(48px, 12vw, 72px)：vw 基准与
   栏宽基准在 ≥1280 处解耦（落地页外层 max-w-[1200px] 把栏钉在 646px，vw 还在涨），
   于是 lg 切双栏那一刻栏宽掉 504px 而字号没掉，末行只剩 "API。" 四字。
   改用 inline-size 容器，标题跟着**栏**走而不是跟着**视口**走。
   --hero-cqi 是唯一的调参旋钮：栏宽的百分比，越大字号越激进。 */
/* 右栏吃 52% 内容宽后左列从 648 收到 529，11.15cqi 会把末行压到 59px 而 lead
   仍卡在 72px 上限 —— 两级标题大小不齐（是右栏变宽带出来的，不是标题自己）。
   lg+ 把旋钮调到 13.61cqi = 72/529：中文标题回到原来的 72px。
   低于 lg 保持 11.15cqi（移动端 40px 不动 —— 移动端是单列，没有右栏这回事）。

   英文另配一档（--hero-cqi-en = 11.43cqi）：英文句子比中文长，72px 时
   "we take it from there." 要 601px，528px 的左列装不下，会断成 4 行
   （"model," 和 "there." 各自孤行）。降到 60px 后两行各自断干净，
   中文不动 —— 两种语言各按自己的行长定档，不共用一个数。 */
```
