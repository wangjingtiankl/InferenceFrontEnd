---
last-verified: 2026-09-27
verified-against: ebc9c0366f4447543c29070d5a4e56e55fccdb23
paths-scope: backend
status: RC handoff — 前端团队反馈五项的处理回执
---

# RC notes — contract-settlement / OpenAPI backfill (2026-09-16)

> **2026-09-27 修订（operator-only 收口，RC blocker）**：本文所述租户侧 `POST /orders/:orderId/{confirm,payments}`、`POST /licences` 与 `/gpu/nodes/*` 已移至内部 `/admin` 面（后端 InferenceAndTrain#64 + 前端 #19 已合并）——确认/登记到账/签发许可只由运营操作，租户合同页只剩创建/取消/只读 + 余额台账；「确认」「录入收款」行内操作、收款表单与 `ORDER_PAYABLE_STATES` 已删。下方 §1 路由表与 §3 相关描述按历史口径阅读。

回执范围：前端团队五项反馈的逐项处理结果。所有 `pnpm` 校验均为本地实跑结果。

## 1. openapi.yaml 补全 — 已补，但反馈的计数需修正

`F:/InferenceAndTrain/docs/openapi.yaml` 现在覆盖全部产品路由。实际缺口比报告大：

| 模块 | 路由数 | 说明 |
|---|---|---|
| contract-settlement | **8**（非 7）| `/orders` POST+GET、`/orders/:orderId` GET、`/orders/:orderId/{confirm,payments,cancel}` POST、`/balances` GET、`/balances/:balanceId/entries` GET |
| invoicing | 2 | `/billing/invoice-requests` POST+GET — 反馈只报了 eval/charges，漏报这两条 |
| eval | 5 | `/eval/runs` POST+GET、`/eval/runs/:runId` GET、`/billing/eval/usage`、`/billing/eval/charges`（export 已有） |
| serving-dispatch | 1 | `/deployments/:deploymentId/timeline` |
| hub-import | 2 | `/hub-import/models`、`/hub-import/versions/:versionId/pin` |
| pool-management | 3 | `/pool/reservations` POST+GET、`/pool/reservations/:reservationId` DELETE |
| model-registry | +1 | 完整性测试抓出的漏网：`GET /models/:modelId/versions`（路径在、方法缺） |

合计 **22 个操作**（反馈口径 8 个）。路由归属修正：`/payments` 不是顶层路由（收款是 `POST /orders/:orderId/payments`，挂在订单下）；`/invoice-requests` 属 invoicing 模块（`/billing/invoice-requests`），不属 contract-settlement。

**防漂移**：新增 `test/openapi-completeness.test.ts` —— 用 `createReferenceModules()` 枚举组合路由 vs yaml paths/methods，framework 模块按类豁免（yaml 本就只做摘要），infra 路由逐条显式豁免。已抓到 1 个真实缺口（上面 model-registry 那行）。后端 `pnpm typecheck` + 该测试 + `org-param-guard` 全绿。

**前端同步**：`pnpm sync:openapi`（`b98984b1 → 7cc50b4d`）+ `pnpm gen:types` 成功，`src/types/openapi.d.ts` 现在含 `ContractOrder`/`ContractBalance`/`EvalRun`/`PoolReservation` 等 32 个 schema。`pnpm typecheck` + `npx vitest run`（130 tests 含新增 contract 组）+ `pnpm build`（tokens guard PASS）+ `check:docs` + `sync:openapi:check` 全绿。

## 2. PR #1（providerId/source-cost 剥离）消费面 — 无存活消费方，mock 已对齐

`src/` 无 `providerId`/`pricePerGpuHour`/`sourceCost`/`pricePerSecondCny`/`utilizationPct`/`deployment.pricing` 的消费者（grep 验证；Billing/Landing 的 `pricing` 命中均为 i18n key/锚点）。但 mock 侧有 5 处 wire 漂移已修复，否则 `VITE_MOCK` 复测是假的：

- `mock/handlers/registry.ts`：catalog 响应去掉多余 `pricing:{}`；capacity 响应收窄为真实三字段 `{gpuType,availableCount,estimatedWaitMs}`；acquire handle 去掉 `providerId`；status 响应改为真实 `{state:'ready',nodes:[tenantGpuNode]}` 形状
- `mock/db.ts` + `mock/seed.ts`：`DeploymentRow.pricing` 字段删除（真实 wire 从无 `pricing`）

## 3. contract-settlement 前端范围 — 已纳入 RC，新建 `/contracts` 页

新增完整页面（resources/states/page/nav/route/i18n/vite+nginx proxy/mock 全链路）：

- **余额池卡片**：`GET /balances` —— 展示 balanceCents/state/expiresAt/overdue + ledger 明细（`GET /balances/:balanceId/entries`，credit/debit + meterKey）。`{balance:null}` 是合法态（非 404），peeler 无法剥 null —— `resources/contracts.ts` 里做了本端点专属 unwrap。
- **订单表**：`GET /orders` —— 金额/套餐/账期（prepay vs N 天账期）/发票抬头/状态/overdue badge；行内操作 draft→confirm（prepay 确认即 settled）、draft|confirmed→cancel（ConfirmDialog）、confirmed→录入收款。
- **收款表单**：`POST /orders/:orderId/payments` —— amountCents + reference（幂等说明文案）；409 ORDER_INVALID_STATE / PAYMENT_OVERPAYS_ORDER 已 humanize。
- **创建订单**：`POST /orders` —— amountCents/plan/titleType/title/taxId（company 必填）/settlementPeriodDays（留空=prepay）/reservationId（可选）。

状态徽章复用 badge.tsx 的 domain 机制（新增 `contract_*`/`balance_*` 前缀 + `contract|balance` domain）。Mock 侧镜像了完整业务语义：draft/confirmed/settled/cancelled 状态机、prepay-confirm 合成回执、reference 幂等、overpay 409、`overdue` 计算字段；`mock/contract.test.ts` 新增 4 个测试 pin 住 wire 形状与生命周期。种子数据覆盖全部可见状态（含一个 40 天账期已过的 overdue 订单）。

**显式排除**：`GET /orders/:orderId` 单条详情页未做（列表已覆盖全部字段，需要时再开）；`/billing/invoice-requests` 属 invoicing 模块，既有 Billing 页已消费，不属于本次 contract-settlement 范围；`confirmed→settled` 由后端结算切片驱动，无租户路由（mock 中账期订单保持 confirmed 即真实语义）。

## 4. 两个 deferred 项 — 已在 HEAD 实现，确认关闭

- **quote plan-units**：`Deployments.tsx` 报价卡片渲染 `POST /sizing/quote` 的 `monthlyTotalCny`（月总额头条）+ `billedGpuHoursPerMonth`（GPU 小时口径）+ `platformFeeCnyPerMonth`/`gpuUsageCnyPerMonth` 拆分 + warnings —— 全部为 plan 单位/总额，无单价/上游成本。
- **eval winner**：`EvalDetail.tsx` 渲染 `report.comparison` —— comparisonTitle + candidate/base 均分、delta（正负着色）、winner badge（candidate/base/tie）。

## 5. SMS 报备 — 注册链路已完成（API 验证），投递 leg 未实测

`_tmp-sms-resolve.ts`（QuerySmsSign + QuerySmsTemplate + GetSmsSign，2026-09-16 实跑）：

- 签名 `成都扶晓科技` **SignStatus=1 APPROVED**，模板 `SMS_512040661` **TemplateStatus=1 APPROVED**
- 运营商报备 `SignIspRegisterDetailList.RegisterStatus=3`（报备成功）三网全绿：移动/电信 09-11、联通 09-12 完成 —— 即 09-13 两次 `CONTENT_KEYWORD` 拦截发生在报备闭环之前；且 RegisterStatus=3 本身意味着已有成功投递样本

**按用户决定跳过实测发送**。残余风险与交接：发送 leg 用 `_tmp-sms-send.ts <phone>` → `_tmp-sms-details.ts <phone> [bizId]` 验证 `SendStatus=2`；若仍拦截再走第二号码/文案简化分支（AddSmsTemplate API 离线，需控制台提交）。runbook `keep-staging-standing.md` 已更新（含枚举反转警示：SignStatus 1=APPROVED、RegisterStatus 3=报备成功）。AK 轮换仍欠账（secret 曾过聊天）——`.env` + VM `.env.staging` 轮换后 recreate。

**RC 判定建议**：phone login 可按「注册完成、运营商报备成功」纳入 RC；若要求投递证据，发一条测试短信即可关闭（探针已就绪，<1 分钟）。

## 阻塞与遗留

- **SMS AK 轮换**：欠账（同上），无代码阻塞
- **`GET /orders/:orderId` 详情页**：显式排除（见 §3）
- **发票开具**：`amountCents/invoiceNumber` 由人工 back office 回填，UI 显示「—」为正确语义
