---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0070-light-theme-remapping-keeps-terminal-dark.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9fe76b742a6307a750bc5ada33a14cef4533a440c9933687768610a4f7a0e891
---

# Frontend ADR-0070: Light theme remapping keeps terminal dark

## Context

Console, landing and auth follow .light, but the terminal needs a dark substrate.

## Decision

Remap semantic surfaces and accents for light mode while explicitly preserving --enterprise-terminal as dark.

## Consequences

Light token changes must not lighten the terminal or code contrast breaks.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:93`

```text
/* 浅色主题重映射 — 控制台、Landing 与登录/注册页均跟随 .light（卡片含在内）。
     终端面板 --enterprise-terminal 在浅色下保持深色（与 index.css「代码块暗色基底」先例一致）。 */
```
