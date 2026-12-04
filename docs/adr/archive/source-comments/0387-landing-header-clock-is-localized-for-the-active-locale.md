---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0387-landing-header-clock-is-localized-for-the-active-locale.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 210e97c242e183bff3a33dabeb8fbfbb16feef20373148e7ffae16d3b4d7e0a7
---

# Frontend ADR-0387: Landing header clock is localized for the active locale

## Context

chrome.tsx displays a small current-time indicator.

## Decision

Format the clock using the active locale and update it through a bounded interval rather than embedding a fixed regional time.

## Consequences

The indicator remains meaningful for international visitors and does not imply a deployment region.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/chrome.tsx:138`, `src/pages/landing/chrome.tsx:139`

```text
// 标尺条 LOCAL TIME 格的本机时钟 — 逐秒走字给首屏一个"此刻"锚点；纯本地事实，
// 不虚构任何服务端指标。独立组件：每秒重渲染只落在这一个 span 上。
```
