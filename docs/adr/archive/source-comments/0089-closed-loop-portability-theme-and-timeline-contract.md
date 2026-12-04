---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0089-closed-loop-portability-theme-and-timeline-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 334ce50d4966814df2b2d6d80378574dc06db33a80eb50570b3091a6842865c7
---

# Frontend ADR-0089: Closed-loop portability theme and timeline contract

## Context

The figure was ported from a workspace prototype that is no longer present, but current integration constraints remain.

## Decision

Scope cl- classes/colors under .closed-loop, use landing fonts and theme classes, keep a 14-second CSS cycle aligned to script time, and let script write only var()/color-mix expressions.

## Consequences

Generic names collide, fixed script colors break themes, and duration drift makes the gate jump; the old prototype is provenance, not a dependency.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/styles/late.css:402`

```text
/* ═══════════════════════════════════════════════════════════
   闭环动画（落地页 hero 右栏）
   版本包沿训练 → 评测 → 部署走一圈，线上只留 3 个数，
   这 3 个数再飞回训练卡，成为下一轮的训练输入。

   这一段是**原版移植**的样式：几何、配色、动画时序与工作区 demo
   `v3-closedloop/index.html` 的 `#art4` 一一对应（极光底、扫光、辉光、
   底部读数栏、薄荷回程轨都在）。落地页只做三处适配：
   ① 类名统一加 `cl-` 前缀并整体收在 `.closed-loop` 作用域里 ——
      原版的 `.trk` / `.ncard` / `.lab` 这类通用名会撞落地页自己的样式；
   ② 颜色从 `:root` 的 `--art-*` 搬进 `.closed-loop` 作用域（`--cl-*`），
      暗色不再靠媒体查询，而是跟落地页一样走 `.dark` 类；
   ③ 字体走落地页自己的栈（Public Sans / JetBrains Mono），
      不引 demo 里的系统字体栈。

   两件事必须对齐，错了画面就散：
   ① CSS 动画的 duration 与脚本的时间轴同长（一圈 14 秒）——
      不这样的话，一轮结束时闸门环会跳回起点（相位在 14 秒处归零而动画还在 21 秒处）。
   ② 脚本只写表达式（var / color-mix），不落具体色值 ——
      主题是 class 驱动的（.light / .dark），脚本算死的颜色在换肤时会与主题脱节。
   ═══════════════════════════════════════════════════════════ */
```
