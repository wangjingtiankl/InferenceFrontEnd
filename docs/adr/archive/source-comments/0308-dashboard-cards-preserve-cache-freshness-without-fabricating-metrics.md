---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a02c7e3e977b6b9112a89e3aca70530e5d38a68d71942e39ab0e3092db6ff554
---

# Frontend ADR-0308: Dashboard cards preserve cache freshness without fabricating metrics

## Context

Dashboard summaries combine model readiness, evaluation activity, training limits, wallet totals, announcements, and health. Several of these resources are shared with other pages or can change after their primary page unmounts.

## Decision

Available versions are read per listed model through the shared detail cache with a bounded list. Evaluation cards keep polling after the Eval page unmounts, training capacity uses the same backend limits source as launch, committed-org wallet totals are reconstructed from balance entries, and announcements use a non-org key shared with Landing with a long stale time and no polling. Missing metrics remain absent and the Layout health probe is not duplicated.

## Consequences

Dashboard badges must not freeze at stale states, quota and wallet numbers must retain their authoritative sources, announcement cache identity must survive page changes, and absent metrics or health data must not be replaced with invented values or duplicate probes.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard-updates.test.tsx:1`, `src/pages/dashboard-updates.test.tsx:2`, `src/pages/dashboard-updates.test.tsx:3`, `src/pages/dashboard-updates.test.tsx:75`, `src/pages/dashboard-updates.test.tsx:76`, `src/pages/dashboard-updates.test.tsx:148`, `src/pages/dashboard-updates.test.tsx:189`, `src/pages/dashboard-updates.test.tsx:190`

```text
// Dashboard "最新动态" 区块 — 平台公告板在登录态下的三分支：列表渲染
// （kind 徽章 + CTA 白名单）、空列表整区隐藏、错误走本页 errorChip + retry
// 惯例。资源 fetcher 全部在网络缝 stub，断言打向 key 与可见文案。
// The no-row answer keeps its grant field: {balance:null} is a wire state,
// and the stub mirrors the surviving fetcher's shape.
// 外链动作一律降级为纯文本 —— CTA 白名单只放 console 相对路径。
// 页面 query 带 retry:1 —— retryDelay:()=>0 让重试立即发生，但仍需
// 几轮宏任务让 fail → schedule → fail → isError 链落定。
```

### `src/pages/Dashboard.tsx:39`, `src/pages/Dashboard.tsx:40`, `src/pages/Dashboard.tsx:64`, `src/pages/Dashboard.tsx:76`, `src/pages/Dashboard.tsx:83`, `src/pages/Dashboard.tsx:95`, `src/pages/Dashboard.tsx:96`, `src/pages/Dashboard.tsx:120`, `src/pages/Dashboard.tsx:139`

```text
// 版本就绪 = lifecycleState==='available'（ADR-0051：hub 权重常驻 hub，没有 Pin 中间态）——
// 模型列表行没有版本字段，只能对已有版本的模型逐个读 versions（≤ 列表上限 20，与详情页共享缓存）。
// 评测卡在仪表板也要轮询 —— Eval 页卸载后该 key 没有别的观察者，active 徽会停在旧状态
// 计量条数据源：训练并发上限（后端 /training/limits 与 launch 同一解析路径）
// 一览的额度条数据源 — 仅 committed org 有余额行；分录用来还原累计充值（Contracts.tsx 同款两段查询）
// 平台公告板 — 非 org 资源：plain tuple key + 裸 useQuery，
// 登录态下与 Landing 共享同一缓存。天级内容，staleTime 给足不轮询。
// derive metrics if present (TrainingJob may carry metrics/evaluation; fallback to no fake data)
/* 全局健康探针由 Layout 顶栏 HealthProbe 承担 —— 页内不再重复渲染 */
```
