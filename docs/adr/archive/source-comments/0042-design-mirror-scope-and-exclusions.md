---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0042-design-mirror-scope-and-exclusions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8a1eba8cd4a8fd92320fea89adabe07e5e3a10c8b033ecd04f7217bd7f318447
---

# Frontend ADR-0042: Design mirror scope and exclusions

## Context

DESIGN.md is a curated mirror and some Tailwind scales do not map one-to-one to CSS variables.

## Decision

Check only documented colors and four named radii; omit aliases, motion/private tokens, typography and spacing.

## Consequences

New mirrored entries expand the contract; checking non-mirrored scales would create false failures.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-design-tokens.mjs:9`, `scripts/check-design-tokens.mjs:10`, `scripts/check-design-tokens.mjs:11`, `scripts/check-design-tokens.mjs:13`, `scripts/check-design-tokens.mjs:14`, `scripts/check-design-tokens.mjs:15`

```text
// 口径（单向）：**DESIGN.md 里的每个镜像 token，必须在 index.css 里存在同值的声明。**
// 反向不查 —— 块是精选镜像，不必复制 index.css 的全部 94 个 token（shadcn 别名、
// 动效档位、闭环路私有 token 都不镜像）。
// 作用域：只查 `colors:` 块（企业色阶）与 `rounded:` 块里那四个具名半径。
// typography/spacing 的值不是 CSS 变量的一对一镜像（是 Tailwind 刻度与字体栈），
// 硬映射只会造出假失败，所以不查。
```
