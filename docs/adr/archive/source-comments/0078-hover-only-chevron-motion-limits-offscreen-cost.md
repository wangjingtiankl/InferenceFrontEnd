---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0078-hover-only-chevron-motion-limits-offscreen-cost.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c2083dea328011947ba4159735012406d29222a1a0fe96ef5ccd3542350bb90c
---

# Frontend ADR-0078: Hover-only chevron motion limits offscreen cost

## Context

A permanent 3px loop consumed compositor work offscreen and did not communicate meaningful continuous motion.

## Decision

Animate only on host hover, share the rule across group and direct triggers, and retain reduced-motion override.

## Consequences

Scroll-heavy pages avoid infinite offscreen animations; new call sites reuse one behavior.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:12`

```text
/* 箭头只在宿主被悬停时才点一下。1.5s 无限循环的 3px 抖动在尚未滚到的分节里
   只是合成开销（实测 8 处调用点常年 9 个 infinite animation，其中 7 个在屏外）；
   3px 往返也低于「连续运动能传达什么」的阈值，悬停才是它该有的触发条件。
   触发器两种：宿主带 group（装饰箭头挂在自己那一行），或箭头直挂的 a/button
   （CTA 类调用点——hero / pricing / cta / calculator / models 共用同一套规则，
   各页不必为这一处动效改代码）。reduced-motion 段已用 !important 兜住这一条。 */
```
