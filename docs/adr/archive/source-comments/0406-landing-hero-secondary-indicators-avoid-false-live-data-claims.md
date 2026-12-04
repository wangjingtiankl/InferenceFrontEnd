---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e28a49f2e75592961d9b2ec60df3cea0bc494feb7b6bed901ea3cd6e4e80dbe4
---

# Frontend ADR-0406: Landing hero secondary indicators avoid false live-data claims

## Context

hero.tsx includes ruler, latency/live-state, and verification badge elements.

## Decision

Present these elements as illustrative interface cues rather than real-time customer metrics; preserve local-time or placeholder semantics and avoid duplicating live badges.

## Consequences

The visual does not imply telemetry or verification that is not actually available.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:112`, `src/pages/landing/hero.tsx:123`, `src/pages/landing/hero.tsx:128`

```text
/* 图纸标题栏（hero 版）— 与页脚 TITLE/LEGAL 签名格同语言的标尺条，首尾呼应：
          LOCAL TIME 本机时钟（逐秒"此刻"锚点，纯本地事实不虚构指标）/ NOTES 徽章行
          （landing.hero.authBadges 数组，件数随文案增删）。原先还有一格 LIVE 镜像演示状态词 ——
          演示卡里的状态徽章就写着同一个词，同一事实出现两次，按 §1 规则删掉。标签是图纸家具
          （EN mono，aria-hidden 同页脚先例），值走 i18n。全宽拉通坐在 hero 底边框上，
          填掉首屏下部死区；grid-reveal 延迟擦入压轴。 */
/* 390 摘掉整格：副标题是 h1 之外首屏唯一还能承载一句主张的文本位，徽章的信息
            增量最低——三枚的内容在块 01（主权）与块 02（兼容面/组织隔离）都能找到。
            sm 起恢复：宽屏上首屏底部有余量，且横屏手机上这行仍可见。 */
/* 徽章由 landing.hero.authBadges 数组驱动（件数随文案增删自动跟随；手写索引在 key
              消失时会把 key 路径本身渲染出来——i18next 未设 parseMissingKeyHandler，默认如此）。
              圆点分两档：首枚是这一行的主张位（accent），其余是同一行的旁证，收成 muted 不抢读。 */
```
