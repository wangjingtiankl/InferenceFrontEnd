---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0385-landing-scroll-progress-is-isolated-per-page-instance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c8f2eda1bbea999e889d47a8ccb5bc9b15782db74b6239e76f41b16b5c22f112
---

# Frontend ADR-0385: Landing scroll progress is isolated per page instance

## Context

chrome.tsx updates the top progress indicator from document scrolling.

## Decision

Install the scroll listener only in the shared landing chrome, update CSS custom state directly, and clean it up on unmount.

## Consequences

Section components do not compete over global scroll state and repeated mounts do not leak listeners.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/chrome.tsx:51`, `src/pages/landing/chrome.tsx:52`

```text
// 导航底边滚动进度线 — 独立小组件自带 scroll 监听（rAF 节流）：重渲染只发生在
// 这 2px 上，不牵动整页；进度 = scrollY / 可滚动高，直接映射 scaleX（无过渡）。
```
