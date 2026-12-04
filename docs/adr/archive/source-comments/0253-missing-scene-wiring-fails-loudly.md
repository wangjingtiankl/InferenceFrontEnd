---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0253-missing-scene-wiring-fails-loudly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eeb06fe0b61fe5e9ae0d81d39b6e4ef0df63571627bbc8b2297c9ce655dcb989
---

# Frontend ADR-0253: Missing scene wiring fails loudly

## Context

The engine expects every animated element in the JSX scene.

## Decision

Throw when a required element is missing rather than silently drawing a partial figure.

## Consequences

Contract drift is visible immediately instead of producing a broken hero.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:73`

```text
/** JSX 里写死的元素 —— 缺了就是接线漏了，直接炸，不要静默画半张图。 */
```
