---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0278-notification-polling-shares-the-shell-cadence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a9cb4478551289f35e505530d44922b45e7b668c061f22de738f325b688bc2c
---

# Frontend ADR-0278: Notification polling shares the shell cadence

## Context

The top-bar unread badge is a lightweight companion to HealthProbe.

## Decision

Poll notifications every 30 seconds to match the shell probe rhythm.

## Consequences

The header maintains a predictable request cadence.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/layout/TopBar.tsx:22`

```text
// 顶栏铃铛的轻量轮询 — 与 HealthProbe 的 30s 壳层节奏一致（constants.ts 不在本任务改动范围）。
```
