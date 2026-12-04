---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0274-readout-wipes-finish-before-the-next-counter-change.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d056931163a94bda606aadfe160bf2f0a37bcb7e70e646201a50d8f204d929a3
---

# Frontend ADR-0274: Readout wipes finish before the next counter change

## Context

Stage and metric text update on independent cadences.

## Decision

Keep each wipe duration shorter than the interval between counter updates.

## Consequences

Readouts never remain half-wiped when their value changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:529`

```text
// 擦出时长要短于「计数器跳一格」的间隔，否则数字永远停在半路。
```
