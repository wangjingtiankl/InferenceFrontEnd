---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0085: Print and screenshot visibility without IntersectionObserver

## Context

Screenshots and printing do not run the entrance observer, so hidden-default content disappears.

## Decision

Keep content visible by default and treat entrance animation as progressive enhancement.

## Consequences

Observer or JS failures cannot remove substantive content.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:282`

```text
/* 4) 内容默认可见 — 整页截图/打印不触发 IntersectionObserver 时章节头不消失 */
```
