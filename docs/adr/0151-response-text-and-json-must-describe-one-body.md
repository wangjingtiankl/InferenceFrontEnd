---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0151: Response text and json must describe one body

## Context

The shared stubResponse implementation mirrors the real single-read Response behavior used by error classification.

## Decision

Serialize the same wire body for text() and json(), because the production error parser reads text once and probes JSON from that text.

## Consequences

Tests cannot make the user-visible message differ from production by returning inconsistent text and object representations.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/fetch-stub.ts:12`, `src/test/fetch-stub.ts:13`, `src/test/fetch-stub.ts:14`, `src/test/fetch-stub.ts:15`, `src/test/fetch-stub.ts:16`

```text
// 一条形状约定（为什么 text() 与 json() 必须讲同一个故事）：真实 Response 的 body 只能读
// 一次，而错误分类器（src/lib/api.ts 的 `parseErrorInner`）**只**读 `text()`，再从那段
// 文本里探 JSON —— 所以 `text()` 必须给出序列化的 wire 形态，`json()` 必须给出同一个 body
// 的对象形态。两者不一致的桩，会让「用户看到的 message 是原文还是解析后的对象」在测试与
// 线上分叉。
```
