---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c9dc7172a54272af476abccbc0f0899384293eac28582b0474cc4e9988bcad92
---

# Frontend ADR-0328: Public legal pages keep localized facts and shared footer identity

## Context

Privacy and terms are public localized pages whose substantive copy lives in locale resources. Their Chinese source provenance and English translation must describe the same legal facts, while filing links repeat landing footer identity.

## Decision

The page renders locale content only, with /en/privacy and /en/terms as real public routes, and reuses landing footer filing links and ICP identity instead of maintaining a second set.

## Consequences

English readers must not receive hardcoded Chinese terms, clause counts, dates, amounts, entities, and filing numbers must stay aligned across translations, and footer identity changes must be made in one shared source.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/legal.tsx:1`

```text
/**
 * 隐私政策 / 服务条款 — public legal pages.
 *
 * 文案住在 locale 里（legal.privacy / legal.terms，zh + en 两份），页面只读
 * locale：/en/privacy 与 /en/terms 是公开路由（App.tsx PUBLIC_PATHS），英文读者
 * 读到的必须是英文条款，而不是硬编码的中文。zh 的措辞逐字来自退役的
 * togence-site 占位页（deploy/togence-site，后端 commit c333995 移除），英文是同一
 * 份事实的翻译 —— 条款条数、日期、金额、主体名与备案号一一对应。
 * 页脚的备案链接与 ICP 号复用 landing.footer.* ，不再另起一套。
 */
```
