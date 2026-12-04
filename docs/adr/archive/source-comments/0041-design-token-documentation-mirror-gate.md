---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0041-design-token-documentation-mirror-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 471c5f844e7114a3a00fdb00399d058f6b85667bcab3260cce0b26e9e1be374b
---

# Frontend ADR-0041: Design-token documentation mirror gate

## Context

The normal token guard scans only TS/TSX, so CSS and DESIGN.md previously drifted while verification stayed green.

## Decision

Require every mirrored DESIGN.md token to exist at the same value in src/index.css.

## Consequences

CSS token edits must update the mirror; the gate is intentionally one-way.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-design-tokens.mjs:4`, `scripts/check-design-tokens.mjs:5`, `scripts/check-design-tokens.mjs:6`, `scripts/check-design-tokens.mjs:7`

```text
// 背景：DESIGN.md 的 token 块自称「restates src/index.css」，但 check:tokens 只扫
// src/**/*.ts(x) —— CSS 与文档都不在射程内。于是 2026-10-24 之前的 AA 对比度改版
// 把 --enterprise-subtle / --enterprise-dim / --enterprise-indigo 换了值，DESIGN.md
// 的块没跟上（三个值各自漂了），`pnpm verify` 一路绿灯 —— 没有闸门能看见文档漂移。
```
