---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0418-landing-shared-cards-use-hover-as-progressive-enhancement.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fbbf3e9cc0c67895cc615bf7a916c9220b435f2ba6783ed17c443931d9ebd029
---

# Frontend ADR-0418: Landing shared cards use hover as progressive enhancement

## Context

shared.tsx provides the common use-case and feature card shells.

## Decision

Apply hover lift only as an optional enhancement and retain a stable resting state for touch, keyboard, and reduced-motion users.

## Consequences

Cards remain readable and operable without pointer hover.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:13`

```text
// hover 按 DESIGN.md 高程公式给双信号：边框加深一档 + 面纸提亮一档（bg-raised）
```
