---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0092-semantic-type-scale-and-shared-eyebrow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6d80ade823e7868145b42a9a994cb7d2b473bc75a25419e9c7e5e05aa65a80a3
---

# Frontend ADR-0092: Semantic type scale and shared eyebrow

## Context

The console needed a block-title tier, retired 10px labels for 11px, and shares one eyebrow treatment. The old h1=40px/h3=14px values are historical, not current.

## Decision

Keep the semantic title tier, 11px minimum labels and shared mono lowercase eyebrow in Tailwind.

## Consequences

Typography changes preserve hierarchy and cross-surface consistency; historical numbers are not current tokens.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `tailwind.config.js:103`, `tailwind.config.js:107`, `tailwind.config.js:112`

```text
// 语义字号阶梯。10px 不再进入系统——小标签统一到 11px eyebrow 档。
// 控制台 h1(40px) 与 h3(14px) 之间原本断层，此档补上区块级标题。
// 全站 eyebrow 唯一规格（Landing 与控制台共用）— mono 小写标签，1.5 行高。
```
