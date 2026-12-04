---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0043-design-token-key-and-radius-mapping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 009c6573b62f142a48970794aa78652213484ad476bd51ca92f1cd46145387dc
---

# Frontend ADR-0043: Design-token key and radius mapping

## Context

Tailwind utility names and CSS variable names differ, and default radius steps lack CSS variables.

## Decision

Map named radii explicitly, default other keys to --${key}, use the enterprise-raised fallback, and exclude default steps and rounded-full.

## Consequences

Renames require mapping updates; the fallback is a compatibility bridge, not general fuzzy matching.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-design-tokens.mjs:26`, `scripts/check-design-tokens.mjs:37`

```text
/**
 * `rounded:` 块里的具名半径 → index.css 的变量名。Tailwind 默认刻度
 * （sm/md/lg/xl）与 `pill`（9999px = rounded-full）没有 CSS 变量，不进这张表。
 */
/**
 * 块的键 → index.css 的变量名。默认 `--${key}`；找不到时按「首段相同 + 末段相同」回退
 * （`enterprise-raised` → `--enterprise-surface-raised` —— 这个块是 Tailwind 工具名的一面，
 * 工具名与 CSS 变量名不同名的地方就在这儿）。
 */
```
