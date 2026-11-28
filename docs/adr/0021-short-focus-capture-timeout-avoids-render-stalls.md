---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0021: Short focus-capture timeout avoids render stalls

## Context

Frequent live re-renders and Playwright stability waits previously stalled a step for 30 seconds.

## Decision

Use a short focus locator timeout and allow smooth scroll/layout to settle before measuring.

## Consequences

Focus capture must not hang the timeline; timeout and settle delay changes need joint review.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:200`, `demo/scripts/record.mjs:201`

```text
// Short timeout: live pages re-render constantly (poll pulses), and the
// default 30s stability wait once stalled a step by exactly 30s.
```
