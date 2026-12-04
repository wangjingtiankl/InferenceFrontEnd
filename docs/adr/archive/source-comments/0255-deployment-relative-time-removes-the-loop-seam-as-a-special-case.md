---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0255-deployment-relative-time-removes-the-loop-seam-as-a-special-case.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6f48dcb51039d174d7925edb86aac86af6434442c155ef868a4d7aa7b41ffed
---

# Frontend ADR-0255: Deployment-relative time removes the loop seam as a special case

## Context

The loop seam falls at the end of the deployment segment.

## Decision

Anchor narrative events to depT while continuing to use gn for geometry.

## Consequences

Deployment, gate, ticket, and landing events remain linear across wraparound.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:270`, `src/components/closedLoop/engine.ts:271`

```text
// depT = 「距部署开始多久」。圈首接缝落在部署段末尾，
// 所有剧情事件都挂在 depT 上 —— 接缝就不再是特例。
```
