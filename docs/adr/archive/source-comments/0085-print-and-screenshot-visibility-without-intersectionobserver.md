---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0085-print-and-screenshot-visibility-without-intersectionobserver.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c30bfe6221be017296618b7574d64586aba13719c0144eeb5fa2d668d87eeac2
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
