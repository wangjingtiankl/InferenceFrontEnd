---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0142-operator-capability-copy-stays-out-of-public-bundles.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fd3ebb0a88b29c28af75c3a8f636196df2a5ffa831f5caa4270c36cdee991bf5
---

# Frontend ADR-0142: Operator capability copy stays out of public bundles

## Context

Public locale tests, the operator import-graph guard, and the Billing namespace registration test.

## Decision

Keep the card-hour ladder and its key names in the operator-only book, load it through the lazy Billing route, register its namespace, and verify public books contain neither values nor revealing keys.

## Consequences

Anonymous visitors cannot read the platform capability ladder, while the operator page cannot render raw pricing namespace keys.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/locale.test.ts:94`, `src/i18n/locale.test.ts:95`, `src/i18n/locale.test.ts:96`, `src/i18n/locale.test.ts:97`, `src/i18n/locale.test.ts:98`, `src/i18n/locale.test.ts:113`, `src/i18n/locale.test.ts:114`, `src/i18n/locale.test.ts:121`, `src/i18n/locale.test.ts:122`, `src/i18n/locale.test.ts:123`, `src/i18n/locale.test.ts:124`, `src/i18n/locale.test.ts:130`

```text
// The operator card-hour ledger's copy (the five band rungs + the card-hour
// unit) is OUR capability table. The public entry chunk ships the whole
// public book to every anonymous visitor, so a key that stays in that book
// is a key the reader can read — the ledger's copy therefore lives in its
// own file, imported only by the console's Billing route chunk.
// The copy and the ledger are two views of one list: a rung with no copy
// would render a raw key on the operator's billing page.
// The public books are the whole bundle of the public entry (`index.html` +
// `en/index.html` share one chunk). Machine form AND our band ladder must
// not be in them: 2026-10-24 ruled that publishing the VRAM buckets
// published our capability table.
/** Every string the book carries — the values AND the key names (the
   *  ladder's rungs are key names: `desc.24G`). */
```

### `src/i18n/operator-isolation.test.ts:1`, `src/i18n/operator-isolation.test.ts:3`, `src/i18n/operator-isolation.test.ts:4`, `src/i18n/operator-isolation.test.ts:5`, `src/i18n/operator-isolation.test.ts:6`, `src/i18n/operator-isolation.test.ts:8`, `src/i18n/operator-isolation.test.ts:9`, `src/i18n/operator-isolation.test.ts:10`, `src/i18n/operator-isolation.test.ts:12`, `src/i18n/operator-isolation.test.ts:13`, `src/i18n/operator-isolation.test.ts:14`

```text
// operator 书（`src/locales/operator.{zh,en}.json`）不能进公开面的静态导入图。
// 为什么这是一条真不变式：`src/locales/zh.json` 与 `en.json` 是**整本**静态 import 进
// bundle 的（`src/i18n/index.ts`），所以公开入口带着这两本里的每一个键与每一个键名。
// 能力表（我们自己的档位阶梯 + 卡时单位）若留在公开本里，就等于把能力表发给读者。
// 于是它搬进了 operator 书，而 operator 书只被**控制台**的 Billing 路由 chunk 导入。
// 「只在懒加载 chunk 里」这件事，静态断言是能验的：公开入口的**静态**导入闭包
// （`src/main.tsx` → …）里若出现 operator 书，就说明它被拉进了共享 chunk。
// 懒加载边（`import('…')`）是另一条边 —— Billing 是 `lazy()` 路由，它走的是那条。
// 这份守卫不跑构建产物断言（`pnpm build` 太慢，不该进 pre-push 门禁）；它走导入图，
// 便宜、确定，且恰好覆盖真正的风险：有人把 operator 书改成静态 import，或者
// 从落地页/公开入口引它。
```

### `src/i18n/operator-namespace.test.ts:1`, `src/i18n/operator-namespace.test.ts:2`, `src/i18n/operator-namespace.test.ts:3`, `src/i18n/operator-namespace.test.ts:4`, `src/i18n/operator-namespace.test.ts:6`, `src/i18n/operator-namespace.test.ts:7`, `src/i18n/operator-namespace.test.ts:8`, `src/i18n/operator-namespace.test.ts:9`

```text
// The operator card-hour ledger's copy lives in its OWN locale book
// (`src/locales/operator.*.json`), registered by the Billing page's module
// scope — so it rides the console's lazy route chunk and never reaches the
// public entry's bundle (see the public-locale guard in `locale.test.ts`).
// The risk this pins: if the namespace were never registered, the operator
// billing page would render the raw KEY PATH ("pricing:rateUnit") instead of
// the copy — and no other suite renders that page, so nothing else would
// notice.
```
