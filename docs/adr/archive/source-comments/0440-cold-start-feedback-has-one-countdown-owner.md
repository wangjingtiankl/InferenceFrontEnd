---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0440-cold-start-feedback-has-one-countdown-owner.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dd68fdc8a00300df207ad795ceeeaff8350015488e3fd937dd8d951d87cbcc0b
---

# Frontend ADR-0440: Cold-start feedback has one countdown owner

## Context

StatusPills renders the cold-start hold state emitted by the inference request policy.

## Decision

Render the current cold-start state and countdown once; do not create a second timer or derive cold-start again from response text.

## Consequences

The user sees one consistent wait estimate and timer cleanup remains owned by the runner.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/StatusPills.tsx:37`

```text
/* 纯信息卡 — 唤醒期中止在控制行的「停止」、重试在回答面板的 pills 里，
              这里再放一对按钮会在手机上叠出三份同效控件 */
```
