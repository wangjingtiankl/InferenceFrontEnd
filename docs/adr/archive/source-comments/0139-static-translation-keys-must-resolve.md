---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0139-static-translation-keys-must-resolve.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7589f883d4cecfcfb7279b193f40ac67e1919e23416ff1c4715cbed69350ec3b
---

# Frontend ADR-0139: Static translation keys must resolve

## Context

src/i18n/key-exists.test.ts supplements zh/en parity with runtime-style key resolution.

## Decision

Resolve exact paths, plural bases, array indices, and the pricing namespace; deliberately exclude dynamic concatenations and option-bearing calls from the static-key regex.

## Consequences

A typo present in both locale books is caught even though parity alone would report equal key sets.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/key-exists.test.ts:1`, `src/i18n/key-exists.test.ts:3`, `src/i18n/key-exists.test.ts:4`, `src/i18n/key-exists.test.ts:5`, `src/i18n/key-exists.test.ts:7`, `src/i18n/key-exists.test.ts:8`, `src/i18n/key-exists.test.ts:9`, `src/i18n/key-exists.test.ts:10`, `src/i18n/key-exists.test.ts:11`, `src/i18n/key-exists.test.ts:12`, `src/i18n/key-exists.test.ts:13`, `src/i18n/key-exists.test.ts:14`, `src/i18n/key-exists.test.ts:15`, `src/i18n/key-exists.test.ts:39`, `src/i18n/key-exists.test.ts:75`, `src/i18n/key-exists.test.ts:129`

```text
// 每个静态 t('…') 键都必须真的存在于 locale 书里（2026-10-25 键路径事故）。
// 事故形状：`src/pages/contracts/OrderActions.tsx` 写的是 `t('contracts.checkout.payNow')`，
// 而 `contracts.checkout` 只有 success / cancelled / failed —— 按钮把
// "contracts.checkout.payNow" 当成字面量印在预付草稿订单行上。
// **zh/en parity 抓不到它**：两本同时写错时键集完全一致，parity 守卫照绿。
// parity 只能抓「单边缺失」，抓不到「两边同款错」。这份守卫抓后者。
//
// 解析按 i18next 的真实查找语义走，覆盖五类键：
//   ① 精确路径（字符串 / 对象 / 数组都算命中 —— returnObjects 取的是对象）
//   ② 复数基键（`audit.count` → `audit.count_one` / `_other`）
//   ③ 数组下标（`landing.hero.authBadges.0`）
//   ④ `pricing:` 命名空间（operator 书 —— 控制台 Billing 路由 chunk 注册的那本）
//   ⑤ 动态键不在射程内：模板字面量与拼接一律跳过（它们由别处的守卫管）
/**
 * 静态 t('…') 调用。键后面必须紧跟 `,` 或 `)` —— 于是
 * `t('a.' + x)`、`t(\`a.${x}\`)`、`t('a.b', { ns: 'x' })` 这类动态/带选项的写法
 * 都不会被误当成静态键。
 */
/** 复数变体：i18next 在基键找不到时按 count 的语种选 `_one` / `_other`（zh 只有 other）。 */
// 守卫若把它们误当成静态键，会立刻报出一片假失败 —— 那就等于没有守卫。
```
