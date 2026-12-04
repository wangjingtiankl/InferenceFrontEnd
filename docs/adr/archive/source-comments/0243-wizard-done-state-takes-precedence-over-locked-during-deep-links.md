---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bc9cd12afe6c4ea296739d262982c7f7691b9c8011d2adfe68bfe10e3db28c6e
---

# Frontend ADR-0243: Wizard done state takes precedence over locked during deep links

## Context

A deep-linked step can already contain values before its dependency query returns.

## Decision

Use the row header as progress, expand current, collapse done into a clickable summary, lock unreached steps, and treat done as authoritative while dependencies load.

## Consequences

Completed work is not misrepresented as inaccessible during transient loading.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/StepShell.tsx:21`, `src/components/StepShell.tsx:22`, `src/components/StepShell.tsx:23`

```text
// Progressive disclosure — 序号/状态圆点就在行头，替代独立进度条：
// current 展开为卡片，done 折叠成可点回的摘要行，未到达的锁定为占位行。
// done 优先于 locked — 深链已带值但依赖数据未返回时，仍是「已完成」而非「锁定」。
```
