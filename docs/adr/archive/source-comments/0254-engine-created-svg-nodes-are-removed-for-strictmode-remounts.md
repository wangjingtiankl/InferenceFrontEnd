---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0254-engine-created-svg-nodes-are-removed-for-strictmode-remounts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6e0a62049f44a5638235933874b7a63c204307fe933c919c7aa65dd2fc41ef4
---

# Frontend ADR-0254: Engine-created SVG nodes are removed for StrictMode remounts

## Context

React StrictMode mounts, unmounts, and remounts effects against the same scene.

## Decision

Track every engine-created node and remove all of them during cleanup.

## Consequences

Probe, tick, claim, and measurement nodes cannot double on the second mount.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:166`, `src/components/closedLoop/engine.ts:306`

```text
/* 引擎自己造出来的节点 —— 收摊时必须收走。
     React 的 StrictMode 会把 effect 跑两遍（挂 → 卸载 → 挂），
     第二次挂载会往同一组里再塞一份：12 格变 24 格、3 格变 6 格，
     旧的那一份还停在首帧不动（永远不亮的那几格）。 */
/* 收摊：把引擎自己造的节点摘掉（探针、轮次格、几何用的隐藏路径），
     否则 StrictMode 的第二遍挂载会把它们再塞一份。 */
```
