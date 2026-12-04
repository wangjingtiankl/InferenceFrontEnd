---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 12577c6f214a1492d0c104bb91254388feb8056a4adc65bd1ebf076717d478c0
---

# Frontend ADR-0072: Dark fallbacks for legacy white and code surfaces

## Context

Some components still use bg-white or inverse code treatments, and code must remain dark/readable.

## Decision

Map legacy white to semantic surfaces and keep code blocks dark while allowing explicit component overrides.

## Consequences

Legacy classes remain usable without per-file migration; explicit dark:bg-white can override intentionally.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:303`, `src/index.css:323`

```text
/* 20 硬编码 bg-white 在暗色下的兜底 — 无需逐文件改，统一降为语义 surface */
/* 20 代码与反色块在暗色下保持深色可读（不随 --ink 变浅），按钮等显式 dark:bg-white 仍可覆盖 */
```
