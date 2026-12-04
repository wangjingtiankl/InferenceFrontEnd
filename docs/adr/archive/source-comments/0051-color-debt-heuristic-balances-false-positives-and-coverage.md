---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0051-color-debt-heuristic-balances-false-positives-and-coverage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8ebeb10cebc7f063dbaec5a0eb68e9e8e02840447980184dc6caaec92ab3d182
---

# Frontend ADR-0051: Color debt heuristic balances false positives and coverage

## Context

Raw hex ignores themes/contrast tooling, but issue references and selectors can resemble colors.

## Decision

Treat quote/bracket-adjacent tokens as colors, require boundaries, accept bare 3/4-digit values only with a letter, and retain the numeric three-digit blind spot rather than the noisy regex that made the baseline useless.

## Consequences

The ratchet detects additions without issue-number noise, but bare #000 can still escape; admitted-gap comments are separate excuses.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-tokens.mjs:28`, `scripts/check-tokens.mjs:30`, `scripts/check-tokens.mjs:31`, `scripts/check-tokens.mjs:32`, `scripts/check-tokens.mjs:33`, `scripts/check-tokens.mjs:34`, `scripts/check-tokens.mjs:37`, `scripts/check-tokens.mjs:38`, `scripts/check-tokens.mjs:39`

```text
// 裸 hex — 不跟随明暗主题（.light 重映射救不了它），也不被对比度工具看见；只许减不许增
// 形状判定（一条命中必须真的长得像颜色，而不是散文里的 issue 号）：
//   ① 引号/`[` 紧邻 → 一定是颜色字面量：'#fff' / "#1a2b3c" / bg-[#123]
//   ② 裸露 → 6/8 位一定是颜色；3/4 位必须含字母（#fff 算，#199 不算）
// 尾部必须是整个 token 的边界（`(?!\w)`），否则 DOM 选择器 '#adapter-base' 会
// 被切成 '#ada' 误判成颜色。
// 早期版本用 /#[0-9a-fA-F]{3,8}\b/ —— 它把散落在注释与测试标题里的 issue 引用
// （gh #199 / (#198)）全当成颜色，基线 41 里 41 条都是这种噪音，真债是 0。
// 这样的基线让棘轮失效：新增一个真颜色也只是 42，护栏看不见。
```
