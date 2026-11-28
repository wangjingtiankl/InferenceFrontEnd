---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0093: Mock demo-key injection is mock-only

## Context

A first mock Playground run otherwise uses a key invalidated by mock restart.

## Decision

Inject the seeded demo key only when VITE_MOCK=true and inject empty for a real backend.

## Consequences

Mock use is frictionless without shipping a demo credential to production.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `vite.config.ts:52`, `vite.config.ts:53`

```text
// Mock 模式下把种子演示密钥注入 Playground（'' = 真后端时不注入），
// 免得 dogfood 首跑拿着一个 mock 重启后必然失效的密钥撞 AUTH_MISSING。
```
