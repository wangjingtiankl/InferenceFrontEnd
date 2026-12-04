---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 90dc0feadab7e044bd3f4163e52778345d86980fb2e401510550e8ea51ddda94
---

# Frontend ADR-0446: Mock inference 401 recovery replaces stale demo keys only

## Context

useInferenceRunner includes a local mock-only recovery path for an expired stored key.

## Decision

In the mock environment, replace a stale stored key with the demo key and continue; keep this compatibility path out of production authentication semantics.

## Consequences

Local demos recover after key rotation without weakening real 401 handling.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/useInferenceRunner.ts:331`, `src/pages/playground/useInferenceRunner.ts:332`

```text
// Mock 模式下 401 基本是 localStorage 里的历史密钥已随 mock 重启失效 —
// 直接换上演示密钥，避免 dogfood 首跑卡死在 AUTH_MISSING。
```
