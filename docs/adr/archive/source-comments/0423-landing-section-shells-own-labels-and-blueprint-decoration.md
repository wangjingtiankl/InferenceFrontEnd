---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0423-landing-section-shells-own-labels-and-blueprint-decoration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ac6294b0274fa5f7ea949925dbb06f8e01232377f0de7770442b089b7a5757fe
---

# Frontend ADR-0423: Landing section shells own labels and blueprint decoration

## Context

shared.tsx wraps landing sections with shared eyebrow labels and background treatment.

## Decision

Keep section numbering and labels in the shared shell, and use blueprint decoration only as a low-contrast background layer.

## Consequences

Labels cannot drift from the section index and decoration does not reduce text contrast.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:94`, `src/pages/landing/shared.tsx:95`, `src/pages/landing/shared.tsx:96`, `src/pages/landing/shared.tsx:104`, `src/pages/landing/shared.tsx:105`

```text
// 分节外壳 —— 落地页九段与 /calculator 共用同一版面节奏（锚点让位 sticky nav / 发丝分隔 /
// 纵向呼吸）。带底纸的那几段另加 relative isolate（底纸 absolute 定位的包含块 + 层叠上下文），
// 并在壳内第一行放 <div className="landing-paper">。此前 9 处各抄一串，改 py-16 只改到一处。
// 图纸家具标签（TITLE / LEGAL / LOCAL TIME / NOTES …）—— 两语言统一 EN mono、aria-hidden，
// 页脚签名格、hero 标尺条、faq 联系块同一式样
```
