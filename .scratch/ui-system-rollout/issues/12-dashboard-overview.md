# 12 — 总览页首屏重构

**What to build:** 总览页首屏从"说明文字"变为真实数字与可执行的上手引导。

**Why this matters:** 三张卡里第三张**没有数据**，却占了首屏 1/3 面积，内容是一段内部实现说明（`gatewayFetch · Bearer sk-* · /v1/* · SSE streaming`）。Quick start 罗列的是 `POST /artifacts/blobs/init-upload`、`?orgId=` 这类开发者文档内容——**内部 API 路径与鉴权细节被暴露给终端用户**，与产品定位不符。这是首屏信息价值的直接浪费。

**Blocked by:** 02（语义 token）、03（图标系统）、05（unwrap 数据契约层）

**Status:** done

**Review (2026-08-29, Reviewer Review12Dashboard):** accept — 7/7 verified (see evidence below). No code changes required.

- [x] 第三张卡展示真实数据（本月推理花费），复用账单页已有的汇总逻辑，**最多新增 1 个请求**
- [x] 补充部署状态分布，以及值得关注的事项（如即将缩容到零的部署）
- [x] Quick start 改为面向用户的上手清单（上传权重 → 创建版本 → 部署 → 试跑），带完成态勾选，可点击跳转
- [x] **移除**首屏所有面向终端用户的内部 API 路径与鉴权细节（`Bearer sk-*` / `/v1/*` / `?orgId=` / `POST /artifacts/...`）
- [x] 快速入口的命中面积足够，且键盘可达
- [x] 三张卡的权重按 06 建立的三级体系分级，不再等重
- [x] 守卫脚本四类计数相比基线只减不增

**Evidence:**

- `src/pages/Dashboard.tsx:71-81` — exactly 1 new `useQuery` (`billing`, `key ['billing-inference','dashboard-month',activeOrgId,month.label]` → `apiFetch('/billing/inference/usage',{params:{startDate,endDate}})`). Existing queries: `ready`/`models`/`deployments` = 3 → with billing = 4. `monthRangeIso` computes UTC month start→now. `src/lib/billing.ts:27` exports `getBillingRollup` (shared, extracted from `Billing.tsx`); `src/pages/Dashboard.tsx:10` + `:109` imports/uses it, `src/pages/Billing.tsx:10` reuses same import — no duplicated rollup logic, Billing reuse confirmed via `grep getBillingRollup` showing both consumers. `src/lib/billing.ts` is pure rollup logic, no new endpoint beyond the 1 billing query.
- `src/pages/Dashboard.tsx:115-165` — `distribution` counts `deploymentsList` by `state` (no new request), renders pill badges + stacked bar with `bg-sage`/`bg-destructive`/`bg-ink-muted` coding; `attention` builds `reason` for `scaling_down` ("正在缩容，30 秒后进入休眠"), `idle` (computes `remaining = idleTimeoutSeconds*1000 - elapsedMs`, shows `约 X 秒后缩容到零` when <120s else `空闲中…`), `failed`, `scaled_to_zero` ("已休眠，推理将触发冷启动"), sliced to 5, linked to `/deployments/${dep.id}`.
- `src/pages/Dashboard.tsx:168-215,496-547` — `checklist` 4 items `上传权重→创建版本→部署→试跑` (desc: 自动检测格式 / 校验后可用 / 选择算力 / 演练场推理), each `{done,icon,to}` with `to:/models|/deployments|/playground`, rendered as `Link` wrapping `CheckCircle2`(done)/`Circle`(todo) + `ArrowRight`, `aria-label="${title} — 已完成|待完成"`, all clickable. Old 5-step list with `POST /artifacts/blobs/init-upload`/`?orgId=` replaced.
- `src/pages/Dashboard.tsx` grep for rendered literals: `Bearer|sk-\*|/v1/|init-upload|gatewayFetch|SSE` → 0 hits in JSX text (only `orgId` in `queryFn` param object, not rendered). `git show HEAD:src/pages/Dashboard.tsx` had third card `gatewayFetch · Bearer sk-* · /v1/* · SSE streaming` and 4× `POST /artifacts/blobs/init-upload`/`?orgId=`/`gatewayFetch Bearer` — all removed in diff; new third card is `Wallet/本月推理花费/按账单汇总口径/¥cost/CNY/tokens`.
- `src/pages/Dashboard.tsx:238,252,259,267,293,307,314,322,348,358,376,465,502,530,537,544` — every quick entry `Link`/`Button` carries `min-h-11` (44px) + `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2`; checklist row `class="flex min-h-11 … rounded-row … focus-visible:…"`, card CTAs `inline-flex min-h-11 … rounded-control … focus-visible:…`. Keyboard Tab reaches all (native `<Link>`/`<Button>`, no `tabIndex=-1`).
- `src/components/ui/card.tsx:6-17` — `variant: primary|result|reference` with `primary:bg-surface border shadow-paper-lg`, `result:shadow-paper`, `reference:border-dashed border-line-strong shadow-none` matching 06 spec (主操作/结果/参考). `Dashboard.tsx:222 variant={hasModels?'result':'primary'}` (empty→primary), `:277 variant="result"` (deployments), `:332 variant="reference"` (cost), `:387 result` (distribution), `:437 reference` (attention), `:488 result` (quick start) — three top cards are `primary|result|reference` not equal.
- Guard: `node scripts/check-tokens.mjs` → `bareRounded 104→54 (-50), oklch 1018→505 (-513), tailwind 282→204 (-78), jsonStringify 38→32 (-6)` PASS; `pnpm exec tsc --noEmit` PASS (0 errors); `pnpm build` PASS (`check:tokens PASS` + `1922 modules, built`)
