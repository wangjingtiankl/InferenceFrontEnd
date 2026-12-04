---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0075-shared-reveal-and-ambient-timing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 911cd141afe7b02f025416a9417bb61b6aa155e820dd246d299f7e85293cdc9b
---

# Frontend ADR-0075: Shared reveal and ambient timing

## Context

Several effects should read as one coordinated motion.

## Decision

Reuse duration tokens, align reveal with badge sheen, shorten cell reveal to fit the stagger, and synchronize sheen/skeleton and ambient/scan cycles.

## Consequences

One token affects multiple surfaces; coordinated timing must be checked across landing and console effects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:362`, `src/index.css:366`, `src/index.css:374`, `src/index.css:377`

```text
/* 时长档位 — fast/base/slow，覆盖所有场景，避免各处自定数值 */
/* 进场族时长 — 上浮(reveal) / 格子群(reveal-cells) / 淡入(fade) / 擦入(grid) / 错落淡入(stagger-fade)。
       reveal 与徽标高光扫过的**延迟**同值：光是跟着徽标浮起之后才扫的，那 0.55s 不是另调的数；
       reveal-cells 比 reveal 短 50ms —— 8 格 × 70ms 已把最后一格拉到 ~1s，rise 再长整段收不住。 */
/* sheen — 章节头徽标高光与 skeleton 同参：同一条 32% 宽光条、同一个 -120%→320% 位移，
       1.6s 是「扫完一趟又不抢戏」的时长；两处不同速会读成两个层。 */
/* ambient — 状态呼吸环与落地页扫描点同周期：两者同屏时不同步会读成两次心跳。 */
```
