---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0067-paper-depth-comes-from-hairlines-before-shadow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e8986aa514c087f03ba10df59e313a5b730ad239c76194a17dd0d5f65d0de241
---

# Frontend ADR-0067: Paper depth comes from hairlines before shadow

## Context

The paper treatment depends on a fine border and small shadow rather than heavy drop shadow.

## Decision

Use a 1px translucent outline plus 2px micro-shadow, with the outline as the primary depth cue.

## Consequences

Theme changes must preserve the hairline hierarchy; removing the border weakens the paper effect.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:32`

```text
/* hairline 微影 — Vercel --ds-shadow-border-small 同款：1px 半透明描边 + 2px 微阴影，
       浮层/卡片的纸感来自描边而非投影 */
```
