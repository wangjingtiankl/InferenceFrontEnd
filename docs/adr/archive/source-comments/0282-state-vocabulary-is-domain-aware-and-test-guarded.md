---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0282-state-vocabulary-is-domain-aware-and-test-guarded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e8c8bcd01601d628f86edc017437698f37c705a5b0b1bca05feffdcf5969707f
---

# Frontend ADR-0282: State vocabulary is domain-aware and test-guarded

## Context

Deployment and training share words such as failed and provisioning but need different meaning.

## Decision

Keep STATE_CONFIG canonical, resolve ambiguous states by domain, preserve training_hold warning and cancellation neutrality, and guard enum/config/locale alignment.

## Consequences

New wire states cannot silently fall back to raw tokens or gray badges, and training work never wears deployment wording.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/badge.test.ts:1`, `src/components/ui/badge.test.ts:2`, `src/components/ui/badge.test.ts:3`, `src/components/ui/badge.test.ts:55`, `src/components/ui/badge.test.ts:56`, `src/components/ui/badge.test.ts:57`, `src/components/ui/badge.test.ts:58`, `src/components/ui/badge.test.ts:59`, `src/components/ui/badge.test.ts:60`, `src/components/ui/badge.test.ts:61`

```text
// 同名状态跨域分词 —— provisioning 在部署域是「正在准备端点…」，在训练域是「资源准备中…」。
// 训练任务的 wire state 里确实有 provisioning（见 src/lib/states.ts TRAINING_ACTIVE_STATES）：
// 不按域分词，一条在等资源的训练任务会挂着部署的措辞（用户在读别人的事）。
// 0249c04（2026-10-26，部署分态全量计数）：把 ADR-0049 的 training_hold 补进了 DEPLOYMENT_STATES
// （src/lib/states.ts），却漏改词汇层 —— STATE_CONFIG 没有它的条目，zh/en 两本 locale 的
// state.deployment 也没有同名键。mock 种子到不了这个状态，全量套件全绿不设防；真后端答该
// 状态时 humanStateLabel 回退英文裸 token、stateBadge 回退灰药丸。
// 本套件把三边对齐钉死：DEPLOYMENT_STATES（编译期 satisfies 锁定 wire 枚举）的每个状态，
// STATE_CONFIG 必须有条目，且其 labelKey 在 zh 与 en 两本 locale 里都存在 —— 新增 wire 状态
// 而漏改词汇层时，这里直接红。
```

### `src/components/ui/badge.tsx:53`, `src/components/ui/badge.tsx:54`, `src/components/ui/badge.tsx:55`, `src/components/ui/badge.tsx:56`, `src/components/ui/badge.tsx:67`, `src/components/ui/badge.tsx:68`, `src/components/ui/badge.tsx:71`, `src/components/ui/badge.tsx:72`, `src/components/ui/badge.tsx:83`, `src/components/ui/badge.tsx:84`, `src/components/ui/badge.tsx:95`, `src/components/ui/badge.tsx:115`, `src/components/ui/badge.tsx:116`, `src/components/ui/badge.tsx:122`, `src/components/ui/badge.tsx:126`, `src/components/ui/badge.tsx:127`, `src/components/ui/badge.tsx:128`, `src/components/ui/badge.tsx:143`

```text
// canonical single source — variant + i18n labelKey (+ optional hintKey), tagged with domain.
// 同名状态跨域分词：deployment.failed =「部署失败」，training.failed =「训练失败」（失败≠未就绪）；
// deployment.provisioning =「正在准备端点…」，training.provisioning =「资源准备中…」。
// 导出仅为键集守卫测试（badge.test.ts）引用 —— 枚举 ↔ 配置 ↔ 词汇三边对齐在此接受检查。
// training_hold（ADR-0049）：预留节点给训练的挂起 —— 与 scaled_to_zero 同族的非活跃稳态
// （serving 有意下线、可恢复：释放后 → loading），非瞬时 in-flight（不用 info）、非故障（不用 danger）。
// training 10 — failed 走 failed_training；已取消为中性次级（用户主动行为，非故障）
// provisioning 同名跨域：训练任务等的是「资源准备中」，不是部署的「正在准备端点…」。
// model lifecycle extras — 'active' is the model's steady state (versions
// never carry it; balances resolve via domain-prefixed keys)
// eval run 4-state (§6.3) — 同名状态跨域分词：eval 域走 eval_* 前缀（见 resolveConfig）
// Prefixed domains resolve via `<domain>_<state>` (eval/contract/balance —
// run/order/pool states share words with deployments but read differently).
// failed 本身无域倾向：显式传 domain 时按域取词，未传时按部署域（同名冲突状态之一，另一处是 provisioning）
// 同名跨域的第二处：部署域「正在准备端点…」vs 训练域「资源准备中…」。
// 训练任务的 wire state 里确实有 provisioning（见 src/lib/states.ts TRAINING_ACTIVE_STATES），
// 不按域分词 = 一条在等资源的训练任务挂着部署的措辞。
/**
 * 人话状态标签（域感知 + i18n）。
 * - `t` 未传时回退为原始状态串（仅兜底场景）。
 * - `domain` 决定跨域状态（failed / provisioning）用哪套词：训练任务传 'training' →
 *   「训练失败」/「资源准备中…」。
 * - hint 为补充说明（如「查看原因」），调用方应渲染成正常尺寸的可点链接，不再用 10px 微字。
 */
```
