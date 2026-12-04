---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0430-retrieval-dialog-fetch-and-download-lifetimes-are-bounded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 00822856179ee147a217d85ec8d8133acfd615f7c541e358bb158c45c3d95a45
---

# Frontend ADR-0430: Retrieval dialog fetch and download lifetimes are bounded

## Context

RetrievalDialog mounts on demand, supports single-file and download-all actions, and closes after use.

## Decision

Mount and fetch only while open, unmount on close, abort in-flight large downloads on unmount, and stop download-all at the first failure.

## Consequences

Repeated opens do not accumulate requests, closing cancels unnecessary work, and partial download-all failures are explicit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/RetrievalDialog.tsx:39`, `src/pages/model-detail/RetrievalDialog.tsx:40`, `src/pages/model-detail/RetrievalDialog.tsx:43`, `src/pages/model-detail/RetrievalDialog.tsx:44`, `src/pages/model-detail/RetrievalDialog.tsx:56`

```text
// 调用方按需挂载本组件（`retrievalFor &&` 才渲染），所以这里不写 open 分支：清单一次拉，
// 关掉即卸载。
// 卸载即掐掉在飞的下载：GB 级对象继续在后台读，用户既看不见也停不下来。不复位 busy ——
// saveFile 的 finally 在 AbortError 分支同样会清。
/** 取回一个文件；返回是否成功 —— 「全部下载」的循环要在第一次失败时停下。 */
```
