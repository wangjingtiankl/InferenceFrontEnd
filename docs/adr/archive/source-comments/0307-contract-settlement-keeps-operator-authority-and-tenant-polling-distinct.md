---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a78461377ab385d7421d9b9ed6b1859319c509d4d42b4aedb1f7100947397ec4
---

# Frontend ADR-0307: Contract settlement keeps operator authority and tenant polling distinct

## Context

The contracts page presents the order-to-prepaid-balance-to-drawdown path for tenants. Confirmation, receipt registration, and invoicing authority remain operator or backend concerns, while tenant checkout returns and invoice applications re-enter this page.

## Decision

Checkout success or cancellation only nudges the existing polling flow. Invoice requests use the contract recorded invoicing details and send only the order id. Non-terminal orders and their balance projections poll because operator actions can change them outside the session; balances also refocus independently, and one prefix invalidation refreshes balance plus entries. Money-flow return targets use the shared safe allowlist, while a missing legacy credit kind retains the old topup label.

## Consequences

Tenants must not be given admin-only controls or asked to re-key authoritative invoice data. Polling and invalidation must tolerate independently changing wallet and order state, and older backends without credit-kind discrimination must not have grants or contract receipts mislabeled as topups.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Contracts.tsx:43`, `src/pages/Contracts.tsx:44`, `src/pages/Contracts.tsx:45`, `src/pages/Contracts.tsx:60`, `src/pages/Contracts.tsx:82`, `src/pages/Contracts.tsx:83`, `src/pages/Contracts.tsx:84`, `src/pages/Contracts.tsx:85`, `src/pages/Contracts.tsx:112`, `src/pages/Contracts.tsx:113`, `src/pages/Contracts.tsx:128`, `src/pages/Contracts.tsx:129`, `src/pages/Contracts.tsx:130`, `src/pages/Contracts.tsx:131`, `src/pages/Contracts.tsx:149`, `src/pages/Contracts.tsx:150`, `src/pages/Contracts.tsx:152`, `src/pages/Contracts.tsx:153`, `src/pages/Contracts.tsx:165`, `src/pages/Contracts.tsx:166`, `src/pages/Contracts.tsx:167`, `src/pages/Contracts.tsx:177`, `src/pages/Contracts.tsx:178`, `src/pages/Contracts.tsx:306`, `src/pages/Contracts.tsx:308`, `src/pages/Contracts.tsx:309`

```text
// State pills: semantic color on the TEXT inside an outline badge — keeps the
// stateBadge() meaning but drops the saturated fill (audit: 描边变体优先).
// Nested span (not a className override) so the color wins regardless of CSS order.
/**
 * 合同结算（/contracts）— 订单列表/创建/取消 + 预付余额池台账。
 * ADR-0030 的 contract → order → prepaid balance → drawdown 资金路径的控制台
 * 视图；确认/收款/签发许可是 operator-only `/admin` 路由（从不经边缘代理），
 * 不是租户契约 —— draft 订单由运营确认并登记到账后生效（RC blocker
 * 2026-09-27）。发票请求属于 invoicing 模块，在 Billing 页 —— 本页不重复。
 */
// gh #199 — PREPAY self-serve checkout return flow. The cashier lands back
// on /contracts?checkout=success|cancel; the orders query already polls
// while any order is non-terminal, so success only needs a refresh nudge —
// the sweep turns draft → settled when the trade confirms.
// REACT-REDIRECT-001 — same target allowlist as wallet topup before
// a money flow navigates the page away.
// gh #199 — invoice application on the contract-order path (13-S4): an
// order in confirmed|settled is an invoiceable obligation; the contract's
// recorded invoicing details are authoritative so the request is one field
// ({orderId}), no title re-keying.
// 非终态订单 = 运营动作（确认/登记到账/签发）在路上 —— 余额与台账可能
// 不经本会话的任何租户写操作而变更，跟着订单一起轮询。
// 余额还可能被钱包充值/用量扣款独立改动（与是否有待处理订单无关）——
// 不常开轮询，回到标签页时刷新（全局 refetchOnWindowFocus 关闭，此处显式打开）。
// 轮询观察到订单状态变化时刷新 'balance' 前缀 —— entries 键嵌在其下，
// 一次 invalidation 同刷余额与台账；兜底三个查询计时器错开时最后一拍
// （prepay 确认即结算在同一事务提交）的一致性。
// 空订单列表自动展开创建面板，给出明显入口（canonical 列表为主区）
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
// nowrap — td 自带 break-words 会把 auto 列宽压到 1ch，CJK 方向词被竖排
// Credit 三分：赠送 (grant) / 合同回款 (order-payment) / 充值 (topup)。
// kind 缺席（旧后端未下发）时保持原充值标签，不得把回款/赠送读成充值。
```
