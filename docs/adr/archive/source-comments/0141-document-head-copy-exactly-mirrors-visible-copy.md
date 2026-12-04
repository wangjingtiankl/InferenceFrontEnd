---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0141-document-head-copy-exactly-mirrors-visible-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1019615d6be38bd62ede0eccab6e7d0eb895fec76302858e05c546af1ece1736
---

# Frontend ADR-0141: Document-head copy exactly mirrors visible copy

## Context

Locale tests pin subtitle and hero copies into HTML and Open Graph assets.

## Decision

Require exact subtitle and hero-title equality across the page, document head, and OG card, ignoring only the documented whitespace differences.

## Consequences

Search results and share cards cannot keep an obsolete headline after the visible landing page changes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/locale.test.ts:46`, `src/i18n/locale.test.ts:47`, `src/i18n/locale.test.ts:48`, `src/i18n/locale.test.ts:64`, `src/i18n/locale.test.ts:65`, `src/i18n/locale.test.ts:66`, `src/i18n/locale.test.ts:67`

```text
// docs/landing-copy.md §4：head 是副标题的第二份拷贝。搜索摘要与分享卡读的是它，改副标题
// 时漏了这两份，外面看到的还是旧口径 —— 页面本身看不出问题，只有真去读搜索结果才发现。
// 按 §4 的「逐字等于」钉住，不做前缀相似之类的软匹配。
// gh #73：hero 标题改写成「模型你选，…」后，head 的三份拷贝（标签页标题、og:image:alt，
// 以及 og:image 源文件 OG 卡的 h1）漏改 —— 页签与分享卡仍在说旧口径（「模型你带来」），
// 与同页 hero 相反。head 是 hero 标题的第二份拷贝，与副标题同一条纪律：逐字钉住。
// 空格不计（en 的 og:title 在逗号后带一个空格，zh 不带；hero h1 本身也是两行）。
```
