---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0272-dynamic-card-stroke-and-filter-use-custom-properties.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3587b0effb3df7b40de48b250085c99f8d8cff750050e249a2f0d713a70f1b89
---

# Frontend ADR-0272: Dynamic card stroke and filter use custom properties

## Context

SVG presentation attributes are overridden by CSS card rules.

## Decision

Drive card outline and filter through --cStroke and --cFilter.

## Consequences

Active card highlights remain visible under the stylesheet cascade.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/render.ts:228`

```text
// 卡片的描边和阴影：走自定义属性，否则 CSS 规则会盖掉表现属性
```
