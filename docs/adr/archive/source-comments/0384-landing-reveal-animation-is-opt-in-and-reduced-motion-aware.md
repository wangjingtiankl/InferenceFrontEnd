---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0384-landing-reveal-animation-is-opt-in-and-reduced-motion-aware.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 76a3e3812630ed0772835d17a1f0fa05992917d685562aaf69d236d086bcb84a
---

# Frontend ADR-0384: Landing reveal animation is opt-in and reduced-motion aware

## Context

chrome.tsx and the closing section share the head-reveal transition classes.

## Decision

Apply reveal motion only when the paired reveal and in-view classes are present, and disable transitions for reduced motion. Entering visibility is progressive enhancement, not a prerequisite for reading.

## Consequences

Content remains visible and stable when animation is unsupported or reduced motion is requested.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/chrome.tsx:7`, `src/pages/landing/chrome.tsx:8`, `src/pages/landing/chrome.tsx:9`, `src/pages/landing/chrome.tsx:10`, `src/pages/landing/chrome.tsx:34`, `src/pages/landing/chrome.tsx:35`

```text
// 章节头进场：进入视口加 .landing-head-in（一次性）；减弱动效或无 IO 时直接显示。
// 泛型而不是写死 HTMLDivElement —— 观察目标可以是任意容器（收尾块挂的是 ul），这里没有
// 任何 div 专属行为；React 的 ref 属性对 T 不变，写死 div 会逼非 div 调用方包一层多余的 div。
// 默认参数让 `<div ref={ref}>` 的调用点不写类型实参。
// 格子群滚动进场容器 — 与章节头 reveal 同一 IO 机制（一次性 .landing-head-in），
// 滚到视口才错落亮起；替换 mount-based 的 landing-stagger（首屏以下的网格不再空放动画）。
```
