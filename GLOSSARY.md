---
doc-type: guide
status: living
owner: src/locales/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
verified-worktree: true
watch-paths:
  - openapi.yaml
  - src/lib/states.ts
  - src/lib/resources/**
  - src/lib/publicRateCard.generated.ts
  - src/locales/en.json
  - src/locales/zh.json
  - src/locales/operator.en.json
  - src/locales/operator.zh.json
trigger: changing customer-facing lifecycle, pricing, eval, or machine-visibility vocabulary
---

# Togence glossary

Product-specific language only. Architecture decisions live in backend ADRs; exact wire enums live in `openapi.yaml`.

| Term | Meaning | Avoid |
|---|---|---|
| **包时** | Dedicated endpoint bought by duration: `day` / `week` / `month` / `quarter`. The family name is not a tier. | 包小时、小时档 |
| **按量** | Non-package deployment (`billingMode: metered`); a billing mode, not missing data. | 计量、按量计费 |
| **历史包** | Package bought before `declaredSpec` existed. Show the badge and expiry; never invent a declaration or duration. | 旧包、迁移包、回填声明 |
| **能力带** | Internal pricing/fulfilment unit, never a SKU or customer-facing term. Exact membership is backend-owned and generated. | 对客说“带”、卡型、GPU 型号 |
| **机器信息** | Card type/count, band, TP/PP, VRAM, provider, rate, cost basis, markup, floor, GPU-seconds. Hidden in render, payload, and export. | 只隐藏渲染、按面豁免、GPU·秒 |
| **版本** | Concrete deliverable: imported base weights or an adapter derived from a base version. Deployment pins a version, not a model. | 检查点、权重文件 |
| **速度** | Committed steady-state output tokens/s per request at declared context and concurrency; excludes TTFT and input processing. | 吞吐、卡速、延迟 |
| **上下文长度** | Maximum total tokens per request, input + output; both service boundary and pricing load point. | 窗口、输入长度、max-model-len |
| **峰值并发** | Simultaneous requests promised at the declared per-stream speed. Not a rate-limit gate; unmeasured rungs are unsellable. | QPS、限流、并发上限 |
| **实测白名单** | Measured card × model-size × context points eligible for a speed promise. No estimate fallback. | rough estimate、估算承诺 |
| **承诺余量** | Bounded discount from measured point to customer promise; platform-owned constant and corrections. | 安全系数、乐观值 |
| **违约率** | Share of production measurements below the frozen promise. Order judgement needs ≥20 same-bucket samples; otherwise “无判定.” | 报错率、失败率 |
| **余量** | Measured P10 ÷ promise; calibration signal, distinct from the discount above. | 与“承诺余量”混用 |
| **超声明** | In-flight concurrency above the declared peak. Legal traffic and a diagnostic bit, not breach evidence. | 超卖、超限 |
| **暂不可售** | No evidence/capacity/model combination can fulfil the declaration. Show explicit reasons and platform alternatives; never silently shrink or queue. | 自动降级、等待名单 |
| **档位可得性** | Whether each duration can be opened now. No warm-up state or hardware explanation is published. | 库存、卡数、预热天数 |
| **梯子** | Shared power-of-two rungs for speed, context, and concurrency. Declaration snaps up to the smallest published rung. | 自由数值；与包时“档位”混用 |
| **可达** | Menu points the platform can promise under current evidence and limits. Empty set means unsellable. | 暂不可用（属于档位可得性） |
| **单流上限** | Physical per-stream rate bound used to narrow sellable points; never itself a promise. | 承诺值、基准 |
| **评测费用** | The only customer amount: `chargedCny`, what was actually settled. Null while queued/running. | 成本、单价、实测成本、档位价 |
| **已结腿** | An eval leg already charged: `settledLegs:[{leg,chargedCny}]`. Tier-bought runs settle once at run level. | 腿汇总、计费行 |
| **部分已结** | Failed run with settled legs and positive fees. State that money was charged; billing row has `id:null`. | 退款、失败扣款、待结算 |
