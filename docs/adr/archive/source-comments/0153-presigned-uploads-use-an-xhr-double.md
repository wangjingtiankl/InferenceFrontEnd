---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0153-presigned-uploads-use-an-xhr-double.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 589b7621b92bc4606f7ed401f48b5a3d46f294b3a09d7e73a488bd11e3cb6d0c
---

# Frontend ADR-0153: Presigned uploads use an XHR double

## Context

FakeXHR stands in for the jsdom upload path.

## Decision

Provide a minimal XHR implementation for presigned PUT progress and expose instances for request assertions.

## Consequences

Upload behavior can be tested without pretending jsdom has a real network upload transport.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/fetch-stub.ts:130`

```text
/**
 * 假 XHR —— 预签名 PUT 那条腿（jsdom 没有真 XHR 上传）。`handler` 由 suite 决定这条腿
 * 怎么答；`instances` 让 suite 事后核对发出了几次、带了什么请求头。
 */
```
