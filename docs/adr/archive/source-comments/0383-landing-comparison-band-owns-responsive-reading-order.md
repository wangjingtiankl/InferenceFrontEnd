---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0383-landing-comparison-band-owns-responsive-reading-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b361350a9b99a886a9d85173bdc9aa57223ee64f8804367251757be91a1ebf60
---

# Frontend ADR-0383: Landing comparison band owns responsive reading order

## Context

band.tsx lays out the customer and legacy-GPU comparison columns.

## Decision

Keep the current-platform column as the visual and reading-order reference, define the legacy column offset from that reference, and preserve mobile stacking without a second independent layout algorithm.

## Consequences

Columns remain aligned across breakpoints and the comparison reads in the intended order.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/band.tsx:3`, `src/pages/landing/band.tsx:4`, `src/pages/landing/band.tsx:5`, `src/pages/landing/band.tsx:6`, `src/pages/landing/band.tsx:7`, `src/pages/landing/band.tsx:9`, `src/pages/landing/band.tsx:11`, `src/pages/landing/band.tsx:21`, `src/pages/landing/band.tsx:22`, `src/pages/landing/band.tsx:26`

```text
// 2026-10-16 由 3×4 表格改为横带（实测 390px 视口）：表格 `min-w-[760px]` 在
// 356px 可视宽里溢出 404px，溢出的正是 Togence 那一列 —— 移动端读者只看得见
// 公共 MaaS 列，全部结论要横滑才拿得到。更根本的是容器错配：这一段的任务是
// 「让用户点头」（认领），表格却是核验装置。横带把阅读序改成先认领、再看答案：
// 场景做成每条的头，三种买法竖排在下面，不需要横滑。
// 判决（✓/✕）从「读者知道问题之前就宣布结论」退回场景之后。块 03 删掉 MaaS 列
// 方传行进来，`oursIndex` 由调用方给，不再由这一层写死「哪一格是我们」。
// max-w-4xl：横带每行只有一句话，拉满 1440px 会在正文右侧留出一大片空洞，
// 也让行长接近 900px。收到 896px 居中，带子自成一块。
/* 场景 = 这条带子的头。读者先认出自己，再往下看各自的答案。 */
```
