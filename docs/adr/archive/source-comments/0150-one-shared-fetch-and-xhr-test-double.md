---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0150-one-shared-fetch-and-xhr-test-double.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bae355397b77af7c424d7d4af07b5faec20ab3a8c14f0f4de34557820b441c4b
---

# Frontend ADR-0150: One shared fetch and XHR test double

## Context

src/test/fetch-stub.ts centralizes response shapes and global fetch installation.

## Decision

Keep wire-shape test doubles in one implementation and leave assertions in individual suites.

## Consequences

Transport tests cannot disagree about response shape because each suite invented a slightly different stub.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/fetch-stub.ts:1`, `src/test/fetch-stub.ts:3`, `src/test/fetch-stub.ts:4`, `src/test/fetch-stub.ts:5`, `src/test/fetch-stub.ts:6`, `src/test/fetch-stub.ts:7`, `src/test/fetch-stub.ts:9`, `src/test/fetch-stub.ts:10`, `src/test/fetch-stub.ts:17`

```text
// 共享的 fetch / XHR 桩 —— src/ 单元测试的**单一实现**（#38）。
// 事故形态（AI-friendliness 审计 4.2）：同一个 fetch 桩在 9 个 suite 里各写了一份 ——
// 五份 `mockFetchJson` 逐字相同；两份错误桩（transport.contract 的 `mockFetchError` 与
// report.test 的 `mockErrorFetch`）签名不同而语义相同；upload.test 另有一份 `jsonRes` +
// `FakeXHR` + `stubFetch`；request-policy 又有一份 `resLike`。桩一多，「wire 形状到底长什么
// 样」就没有单一答案了 —— 而形状正是 transport.contract 那份存在的理由。
// 这里只放**形状**（Response 的最小实现 + 换 globalThis.fetch 的手法），不放断言：
// 断言属于各自的 suite。
//
```
