---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0457-advanced-training-controls-stay-outside-the-step-accordion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0e302f7211e0ce1834c094d8a949ea15c54fafbad30c45db5acd9e503c26a6ec
---

# Frontend ADR-0457: Advanced training controls stay outside the step accordion

## Context

JobForm places advanced controls and manual-ID/state-filter fallbacks after the step accordion.

## Decision

Keep advanced disclosures outside the accordion so editing a step cannot unmount user-entered advanced state; obsolete machine wording does not change this current layout constraint.

## Consequences

Selections survive step transitions and narrow/mobile form changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobForm.tsx:370`

```text
/* Advanced disclosure — 跨步手动回退 + 自定义显卡 + 服务端筛选；放在手风琴外，编辑手动 ID 不会因跳步被卸载 */
```
