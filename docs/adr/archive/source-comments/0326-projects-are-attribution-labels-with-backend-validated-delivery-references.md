---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4a8373c732e916d392a55a7d485b4eff57f5b2c3cdc900ddd4232f5b8705594d
---

# Frontend ADR-0326: Projects are attribution labels with backend-validated delivery references

## Context

Projects group workloads and billing inside one studio organization for client attribution and white-label delivery. The generated schemas lag the wire for some project fields, and project pickers are convenience controls rather than authorization.

## Decision

Projects are not tenants and clients never log in. Workload projectId is optional and omitted when unattributed, detail usage reconciles drawdown and debit rather than storage, packaging references come from deployments and completed eval runs while the backend still rejects foreign or archived projects, and empty-org states retain the standard guard rather than hand-rolled variants.

## Consequences

Project attribution must not become an isolation boundary, usage totals must keep the documented ledger basis, picker filtering cannot replace backend validation, and missing schema fields require narrow hand-written refinements rather than rest-spreading wire objects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/empty-org.test.tsx:1`, `src/pages/empty-org.test.tsx:2`, `src/pages/empty-org.test.tsx:3`, `src/pages/empty-org.test.tsx:18`, `src/pages/empty-org.test.tsx:19`, `src/pages/empty-org.test.tsx:67`, `src/pages/empty-org.test.tsx:68`, `src/pages/empty-org.test.tsx:91`, `src/pages/empty-org.test.tsx:92`

```text
// Empty-org smoke — a brand-new org has zero deployments, jobs, and usage.
// Pages must render their designed empty states, not a crash boundary or a
// blank screen. Resource fetchers are mocked to empty payloads the way
// Partial mock — stores/locale pulls the real initReactI18next, so the i18n
// instance still initializes; only the hook is stubbed to echo keys.
// Mounted roots stay subscribed to the org store — track and unmount every
// mount between tests (same discipline as OrgRouteGate.test.tsx).
// flush() covers microtasks; one macrotask round inside act lets TanStack's
// deferred observer notifications commit the post-resolution render.
```

### `src/pages/ProjectDetail.tsx:37`, `src/pages/ProjectDetail.tsx:43`, `src/pages/ProjectDetail.tsx:73`, `src/pages/ProjectDetail.tsx:74`, `src/pages/ProjectDetail.tsx:75`

```text
/** Wire carries projectId on workloads; the generated schemas have not
 *  backfilled it (same pattern as ContractBalanceEntryView.kind). */
/**
 * 甲方项目详情（/projects/:projectId）— 元信息、项目账单汇总（结算台账口径）、
 * 交付清单打包与白标导出。usage 数字对账依据 = 各 workload 归属到本项目的
 * drawdown/debit（storage 不入项目汇总）。
 */
// Packaging pickers: endpoints come from the deployments list, reports from
// completed eval runs. Backend still validates every ref (foreign project →
// 400, archived project → 409) — the pickers are a convenience, not a gate.
```

### `src/pages/Projects.tsx:28`, `src/pages/Projects.tsx:29`, `src/pages/Projects.tsx:44`, `src/pages/Projects.tsx:65`, `src/pages/Projects.tsx:66`

```text
// State pills: semantic color on the TEXT inside an outline badge — same
// pattern as Contracts (描边变体优先).
/**
 * 交付工作台（/projects）— gh #199 slice 1 的甲方维度：一个工作室 org 内按
 * 甲方项目归账。项目是归属标签而非租户 —— 甲方永不登录；workload 创建表单
 * 的 projectId 选择器把消耗盖到项目下，详情页给出 usage 汇总与白标交付清单。
 */
// 空列表自动展开创建面板（canonical 列表为主区）
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
```
