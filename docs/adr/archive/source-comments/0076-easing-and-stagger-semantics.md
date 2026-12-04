---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0076-easing-and-stagger-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9ece94f7be2c73f0f653a3a396c15759ad0cc0408e4c4d4bc997f0b733e12d67
---

# Frontend ADR-0076: Easing and stagger semantics

## Context

Different motions communicate different meanings; generic easing makes loops or progress misleading.

## Decision

Reserve deck easing for landing entry, symmetric in-out for ambient loops, linear for constant-speed progress/marquees, and shared stagger tokens.

## Consequences

Progress must not appear to decelerate, loops must not jump at seams, and grid changes should not need hand-tuned delays.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:383`, `src/index.css:386`, `src/index.css:390`

```text
/* deck — 落地页进场主曲线（easeOutExpo 族）。进场/擦入/淡入/角标/盖章全走它，
       是这一页的默认手感：它是第四种曲线，不能并进 enter/exit 假装同族。 */
/* in-out 只给无限循环的环境动效：加速—减速必须对称，否则每圈接缝处能看见速度跳变。
       linear 只给「恒速」的进度线与跑马灯：进度线一旦缓动就变成「在减速」，读错语义。 */
/* 错落步进 — 通用 50ms 之外的另三档：档位是阶梯形状、乘数是位置（calc(step * n)），
       改步进只动这四个 token，格子数变化不必重落数字。 */
```
