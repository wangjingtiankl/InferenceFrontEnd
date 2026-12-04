---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0421-landing-tier-controls-share-one-class-and-selection-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1ebe0eb70008a90d469c2f8b26284989a932ad1d01f0f028a8f733252be08f93
---

# Frontend ADR-0421: Landing tier controls share one class and selection contract

## Context

shared.tsx supplies the segmented control styling used by pricing and related landing controls.

## Decision

Define selected and unselected states in one shared class contract rather than copying component-specific class combinations.

## Consequences

Keyboard focus, active color, and spacing remain consistent across tier controls.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:62`, `src/pages/landing/shared.tsx:63`, `src/pages/landing/shared.tsx:64`, `src/pages/landing/shared.tsx:65`

```text
// 时长档切换控件（块 04 价目表）—— 一条连起来的轨道，四个等宽段，选中的那一段是
// 实心 indigo。四个散落的胶囊读起来像四个独立按钮（选哪个？），连成一条轨道才读成
// 「同一个控件的四个档」。两套段类串形状相同，只有配色不同：选中态只差一个颜色。
// 触达下限 44px 只在移动端生效（sm 起用 h-9），与 navPill 同一套断点规矩。
```
