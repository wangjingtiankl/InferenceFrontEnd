---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0386-landing-section-rail-uses-one-shared-index-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 665a3596ee8175fab3a908a2edb25b4cbab997847164fba410985774b22f8ad1
---

# Frontend ADR-0386: Landing section rail uses one shared index contract

## Context

chrome.tsx maps page sections to the side rail and highlights the current section.

## Decision

Derive rail order from shared section indices rather than duplicating per-component counters; only the active section receives emphasis.

## Consequences

Adding or reordering a section cannot silently desynchronize labels and scroll highlighting.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/chrome.tsx:78`, `src/pages/landing/chrome.tsx:79`, `src/pages/landing/chrome.tsx:80`, `src/pages/landing/chrome.tsx:95`

```text
// 图号与标签都取自 `Landing.tsx` 的 `railSections`（由 LANDING_SECTIONS 派生），
// 轨与章节头不可能各报各的号。同样独立成组件，高亮重渲染不外溢；anchor 原生跳转吃
// 全局 scroll-behavior: smooth（reduced-motion 时全局规则已降级为瞬时）。
// 视口上沿 40% 线压到的最后一个分节即当前节（与 sticky nav 遮住首屏的语义一致）
```
