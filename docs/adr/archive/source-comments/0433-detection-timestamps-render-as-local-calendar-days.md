---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0433-detection-timestamps-render-as-local-calendar-days.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ef3f16242ddc7ee50d87d37d6c4f38314147279798702a908d3dabcb7962087b
---

# Frontend ADR-0433: Detection timestamps render as local calendar days

## Context

VersionsCard and its tests display detectedAt provenance dates.

## Decision

Treat detectedAt as the fact timestamp and format the local calendar day; do not slice an ISO string into a UTC date.

## Consequences

Users in non-UTC timezones see the correct local day and tests verify calendar semantics.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/VersionsCard.test.tsx:13`, `src/pages/model-detail/VersionsCard.test.tsx:14`, `src/pages/model-detail/VersionsCard.test.tsx:15`, `src/pages/model-detail/VersionsCard.test.tsx:16`, `src/pages/model-detail/VersionsCard.test.tsx:107`

```text
// 事实自己的日期（gh #249）：wire 的 `detectedAt` 是**事实本身**的日期 —— 继承来的那份
// 带着 base 的日期，重解析盖上它自己那次的日期；legacy 行与没有事实的行是 null。控制台
// 把它落在事实格里（附属于事实、比事实本身次级的一行），只到日（`YYYY-MM-DD`），时区跟
// 本页其它日期一致（用户本地时区）。没有日期就不显示那行 —— 不留空位、不写「—」。
/** 那个 ISO 串在**本地时区**的日历日 —— 期望值另写一遍（实现是手写的年/月/日）。 */
```

### `src/pages/model-detail/VersionsCard.tsx:269`

```text
/**
 * 事实的日期 —— 只到日（`YYYY-MM-DD`），时区跟本文件已有的日期渲染一致（用户本地时区，
 * 不是把 ISO 串按 UTC 裸切：那是**另一个**日历日）。事实本身没有日期（legacy 行、没有
 * 缓存事实的行）就什么都不显示 —— 不留空位、不写「—」。
 */
```
