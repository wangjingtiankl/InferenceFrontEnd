---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0152-unmatched-fetch-stubs-fail-closed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 20d9f6fc42a62a38e6ed435b3f670a7efd38a74c845e328487047ba2b6e9d03c
---

# Frontend ADR-0152: Unmatched fetch stubs fail closed

## Context

stubFetch installs a URL-dispatching global fetch double.

## Decision

Return 404 for an unmatched route instead of a silent successful response.

## Consequences

A missing stub cannot turn a request that should fail into a green but meaningless assertion.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/fetch-stub.ts:87`

```text
/**
 * 按 URL 片段分派的 fetch 桩 —— **顺带装上 globalThis.fetch** 并把它返回。
 * 未命中任何片段的路由答 404（不是静默成功）：静默成功会让「这个请求本该失败」变成
 * 一条通过的空断言。
 */
```
