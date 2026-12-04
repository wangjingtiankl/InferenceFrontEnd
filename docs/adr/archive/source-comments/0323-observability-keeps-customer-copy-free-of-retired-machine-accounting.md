---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 434149fc57dc78163c661f2075fa0909106c4b0c5c25558dd744afabf30356d9
---

# Frontend ADR-0323: Observability keeps customer copy free of retired machine accounting

## Context

Observability presents time-windowed operational data and settled customer amounts. Its raw payload can still contain legacy machine-accounting units that no longer belong on the tenant face.

## Decision

Empty memo inputs are module constants, the Today preset anchors at mount rather than reading a clock during render, only settled amounts are shown, and the entire raw payload is withheld when it carries retired per-second card accounting. The Layout health probe is the single global probe.

## Consequences

Preset highlighting must not drift across midnight, memo identities must remain stable, machine units must not leak through either summary or raw views, and health must not be probed twice.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Observability.tsx:29`, `src/pages/Observability.tsx:70`, `src/pages/Observability.tsx:71`, `src/pages/Observability.tsx:146`, `src/pages/Observability.tsx:147`, `src/pages/Observability.tsx:181`

```text
/** The empty lists are CONSTANTS, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the `useMemo`s that
 *  depend on it (the lint flags exactly that). */
// 预设分段控件的选中态：与当前 from/to 草稿对齐（Billing 同一判定）
// "今天"锚定在挂载时刻：渲染期读时钟会让高亮跨零点漂移。
// 只有结算后的金额进对客面：推理/训练的按秒卡量已从客户面退役（GLOSSARY 机器信息），
// 原始负载里同样带着那个单位，所以整块原始负载不渲染。
/* 全局健康探针由 Layout 顶栏 HealthProbe 承担 —— 页内不再重复渲染 */
```
