---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0422-landing-navigation-links-share-one-styling-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 670e8e88b064d4d58a244628e0b570f498487529391e4f6395c754bcf6479ce5
---

# Frontend ADR-0422: Landing navigation links share one styling contract

## Context

shared.tsx defines reusable link classes for header and section actions.

## Decision

Use shared base, emphasis, and quiet link classes rather than divergent one-off color and hover rules.

## Consequences

Navigation hierarchy remains consistent as sections evolve.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:74`, `src/pages/landing/shared.tsx:75`, `src/pages/landing/shared.tsx:76`

```text
// 原先这些串在 Landing.tsx 里按出现位置各抄一份（顶栏抽了两个 const，登录链接与页脚
// 四分支仍是字面量），改 hover/焦点环只改到一部分：同一视觉角色出现两种行为。
// 现在按「视觉角色」命名，一处改全页跟随。
```
