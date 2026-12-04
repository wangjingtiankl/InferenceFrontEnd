---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0137-interpolation-counts-must-render.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 43a3c5a444f45f5331df4cfc9cb459b5f02dd8a89853733ca4109d15cf7fad89
---

# Frontend ADR-0137: Interpolation counts must render

## Context

Locale regression suites for count plurals and the training resume quota.

## Decision

Require count-based translations to print the number, and separately guard the two-number current/max resume message that the generic count guard cannot see.

## Consequences

A missing placeholder cannot silently turn a numeric choice or quota into unit-only or numberless copy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/count-keys.test.ts:1`, `src/i18n/count-keys.test.ts:2`, `src/i18n/count-keys.test.ts:3`, `src/i18n/count-keys.test.ts:4`, `src/i18n/count-keys.test.ts:5`, `src/i18n/count-keys.test.ts:6`, `src/i18n/count-keys.test.ts:7`, `src/i18n/count-keys.test.ts:8`, `src/i18n/count-keys.test.ts:30`, `src/i18n/count-keys.test.ts:63`, `src/i18n/count-keys.test.ts:64`, `src/i18n/count-keys.test.ts:65`, `src/i18n/count-keys.test.ts:66`

```text
// 拿 count 去调 t() 的键，必须真的把那个数印到屏幕上（2026-10-21 /calculator
// 「你自己的卡数」事故）：那个下拉曾把 1 / 2 / 4 三个选项全印成「卡」—— 复数键
// （_one / _other）的译文里没有 {{count}}，i18next 只吐量词，数字在渲染前就丢了；
// 读者在三个一模一样的选项里挑自己有几张卡。
// 这份测试钉住整类事故：凡是拿 count 调 t() 的键，zh 与 en 都必须解析得到，
// 且 count=1 与 count=2 渲染出**不同的字**（渲染成同一串字 = 数字丢了）。
// 2026-10-24：那个下拉随自建侧的机器形态一起退役了（读者只填一个数），但事故的
// 形状没有退役 —— 下面那条断言守着退役，通用守卫继续管住仓里剩下的每一个 count 键。
/** 拿 count 调 t() 的全部静态键（动态键不在这份守卫的射程内）。 */
// 上面那条通用守卫只认得 `count` 这一个变量名。训练详情的额度标题印的是**两个**
// 数（`{current, max}`，来自 wire 上的 `job.resume` 派生对），所以它落在通用守卫
// 的射程之外 —— 事故形状却一模一样：译文丢了占位符，读者只看得到一句没有数的话。
// 数字来自契约（ADR-0076：一句 UI 主张要有一根线上的持有者），占位符就得在。
```
