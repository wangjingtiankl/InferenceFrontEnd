---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0140-legal-copy-is-language-specific-and-structurally-stable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7e8b049d47d2fe720d2a3900812ae33a440c6b4caa8f866deeafa04865a23626
---

# Frontend ADR-0140: Legal copy is language-specific and structurally stable

## Context

Public legal-page tests compare zh/en clauses and rendered English copy.

## Decision

Keep legal copy out of component source, forbid Chinese in English body text, compare clause counts rather than translated titles, and avoid raw JSON serialization in TSX.

## Consequences

English legal routes cannot regress to Chinese clauses or drift structurally while translated headings remain free to differ.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/legal-copy.test.tsx:1`, `src/i18n/legal-copy.test.tsx:2`, `src/i18n/legal-copy.test.tsx:3`, `src/i18n/legal-copy.test.tsx:4`, `src/i18n/legal-copy.test.tsx:5`, `src/i18n/legal-copy.test.tsx:32`, `src/i18n/legal-copy.test.tsx:66`, `src/i18n/legal-copy.test.tsx:109`

```text
// 公开法律页（/privacy、/terms、/en/privacy、/en/terms）按语言出文案。
// 旧实现把条款硬编码在 legal.tsx 里 —— 英文路由 /en/privacy 读到的还是中文条款。
// 这份守卫钉住四件事：en 的 legal.* 里不留中文；legal.tsx 里不留硬编码中文
// （注释除外 —— 注释是给人看的，不是给人读的）；zh/en 两份条款结构一一对应
// （不增不减条款）；英文路由真的渲染英文条款。
/** 把 legal.* 摊平成一段可检索的文本（不走 JSON 序列化 —— token 守卫禁它）。 */
// 只比结构（每节几条），不比对标题文字 —— 标题要翻译，节数不能变
// 正文里一个中文字都不能有（备案号在页脚，是备案机关的登记号，不在此列）
```
