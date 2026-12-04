---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0244-ambient-streams-use-measured-language-safe-lanes.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fe28365819c67235ac24bd88288f72cea207223c036b4798b79548e96ca005c8
---

# Frontend ADR-0244: Ambient streams use measured language-safe lanes

## Context

Pure-CSS comet trails cross the hero and must not strike localized copy.

## Decision

Randomize within measured bands, derive breakpoint bands from worst-case copy heights, keep tracks in top clearance, avoid the language-dependent narrow gap, and hide for reduced motion.

## Consequences

The effect stays ambient across locales and viewports without obscuring the claim or CTA.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/StreamAmbience.tsx:3`, `src/components/StreamAmbience.tsx:4`, `src/components/StreamAmbience.tsx:5`, `src/components/StreamAmbience.tsx:6`, `src/components/StreamAmbience.tsx:10`, `src/components/StreamAmbience.tsx:15`, `src/components/StreamAmbience.tsx:16`, `src/components/StreamAmbience.tsx:17`, `src/components/StreamAmbience.tsx:18`, `src/components/StreamAmbience.tsx:19`, `src/components/StreamAmbience.tsx:20`, `src/components/StreamAmbience.tsx:21`, `src/components/StreamAmbience.tsx:22`, `src/components/StreamAmbience.tsx:23`, `src/components/StreamAmbience.tsx:24`, `src/components/StreamAmbience.tsx:25`, `src/components/StreamAmbience.tsx:26`, `src/components/StreamAmbience.tsx:27`, `src/components/StreamAmbience.tsx:69`, `src/components/StreamAmbience.tsx:70`

```text
// hero「数据流」环境层：彗星包，纯 CSS 循环（stream 是 hero 独占的品牌签名）。
// 纯 CSS transform/opacity 动画，常驻循环，motion-reduce 下整体隐藏。
// lane 位置每次挂载随机（分带内抖动）：固定轨道重复切同一行文字会读作机械底纹；
// 抖动后横穿依旧，但每次访问的落点不同——氛围在、刀口不重复。
// 内联自定义属性 TS 不认类型：轨道纵向位置由 late.css 按断点读这三个变量
// 分带是量出来的，不是估的。彗星横穿整个 hero，只要任一条分带压住文案块
// （.landing-hero-stagger：徽章→题→副题→CTA→起价行），静止帧就是一道划穿标题的
// 横线。各断点下文案块占 hero 高度的 headless 实测最不利上沿：
//   <640      6.7%      <640 是单列，文案只占上半屏
//   640–1024  10.3%
//   ≥1024    19.6%      lg 起左右分栏，文案几乎填满整列
// 所以全部轨道都收进文案块上方的顶部留白，并按档留出余量（上沿减去本档最高轨道
// ≥1.2% hero 高度，彗星头点 ±3px 也让得开）。
//
// 不要把轨道改放「文案块底沿与下方不透明面板之间那道窄缝」：缝的位置是
// (H − 标尺条高 − 24px)/H → (H − 标尺条高)/H，而标尺条高**随语种和徽章件数变化**
// （zh 三条徽章 37.5px，en 三条徽章 59.5px）。同一个百分数在两种语言里落在缝的两侧
// ——实测 zh 要 ≥93%、en@1440 要 ≥90.1%、en@1024 又要 ≤89.7%，无解，窄缝档已撤。
// 不再画静态 lane 细线——被不透明底色元素截断时读作「线断了」；
// 彗星自带尾迹，钻过文字块底部是自然的「穿行」，不需要轨道线。
```
