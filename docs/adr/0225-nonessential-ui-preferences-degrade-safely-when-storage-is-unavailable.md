---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0225: Nonessential UI preferences degrade safely when storage is unavailable

## Context

Sidebar collapse and announcement dismissal use storage that can fail in privacy-restricted contexts.

## Decision

Treat write failure as session-only state and allow the announcement to return next session rather than blocking the UI.

## Consequences

Storage denial does not break navigation or announcement rendering.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/Layout.tsx:48`, `src/components/Layout.tsx:116`

```text
// 隐私模式等写失败 — 折叠仅存活于本会话，可接受
// storage unavailable — the banner simply returns next session
```
