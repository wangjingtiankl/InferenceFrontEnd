---
doc-type: decision-record
status: decided — implementation pending (落地后回填本文件状态)；2026-09-25 边界修订见文首；2026-09-26 计费模型修订（ADR-0036 取代订阅）见文首；2026-09-29 双轨定价修订（ADR-0041）见文首
last-reviewed: 2026-10-03
---

# Togence 商业模式文档

> **版本**: v1.1 — 2026-09-01 投资备忘录补丁（项目近完工，作废 48h MVP，落地活命改动）  
> **状态**: 已决策，待前后端分头实现  
> **市场**: 中国为主，B 类 Applied AI Team 为主营收  
> **关联**: `PRODUCT.md` / `frontend-contract.md` / `openapi.yaml` / `mock/db.ts` `GPU_CATALOG`

> **2026-09-25 边界修订（ADR-0039 决策 3）**: 本文原先以「数据未离域 / 数据不出域 / 数据不出 VPC」作为定位与账单话术，**该表述已停用**。规则：任何面向客户/投资人/投标的表面都不得声称 prompt、补全或客户数据不经过我们的网络，除非该句同时点明真正兑现它的**交付形态**。流量（prompt/补全）不经过我们网络的声明只能由**交付形态 (a) 客户边界数据平面**（我们的算力节点与网关进入客户边界）兑现，而形态 (a) **尚未构建**；**形态 (b) 完全私有化部署**（许可、按环境年计价，我们的控制面与数据面都运行在客户基础设施上，交付含维护）是当前唯一在售的私有化形态；节点落位类（`VPC-bound Deployment`）只能声明**构件收敛**——权重、数据集、检查点、缓存留在客户 VPC，流量不在其列。下方所有历史话术按此口径理解，面向客户/投资人不得再原样引用。

> **2026-09-26 计费模型修订（ADR-0036/0037/0038/0039）**: 本文的**订阅/平台费**层已被 ADR-0036 废止——§3.2「阶梯订阅」、§4「Coding Plan」、§5 数据模型里的 `subscriptions` 表、以及 mock 预置的 40/90/200h 订阅 seed **已不存在**。注意 `GET /billing/subscription` / `POST /billing/checkout` / `POST /billing/cancel` 三条路由是 **retired-in-place**：仍由 framework `@saaskit/module-billing` 挂载（`openapi.yaml` 各自 `summary` 里标注 `RETIRED`），mock 也仍在服务（`mock/handlers/mlops.ts`），只是控制台不再调用、也不得重新调用——口径见 `frontend-contract.md` §15。现行模型：全部 GPU 消耗按**卡时**单计价（24G ¥2.6 / 48G ¥5.5 / 80G ¥18 / 80G-H ¥33 每卡时，公开价目收敛为 4 档），**预付余额即消费上限**（`POST /billing/topup` 充值 + 合同转账是唯一资金路径），赠额是独立台账（ADR-0037），私有化按**环境年 licence** 计价（ADR-0039，形态 (b) 已构建，形态 (a) 不签发）。收款侧：订阅式定期代扣已被 ADR-0038 换成**预付余额上的自动充值授权**（合同派生，控制台暂无界面），对本主体的人工代扣仍关闭，可行为 Alipay「AI订阅」路线且尚未开通；余额提醒按 owner 决策 2026-09-26 **关闭**——现金只经人工流入。下方订阅相关表格一律按历史口径阅读。
>
> **2026-09-29 双轨定价修订（ADR-0041）**: 上一段「全部 GPU 消耗按**卡时**单计价」的**对客面**已被 ADR-0041 收窄——card-hour 降级为**内部成本单位**（occupancy 计量、ready→release 记账机制不变，仍是两条产品线共同的定价基准），平台只卖两条产品线：**Track A** 精选目录按 token 计费（¥1.0–1.5/百万 token 带，目录成员即热集，预付钱包按 `catalog_tokens` 扣减）与 **Track B** 专属端点包天/周/月/季一价全包（档位基准 × 乘数 1.8/1.4/1.3/1.15，冷启动/上架/存储都在包内，期内常驻保温）。**按小时端点已移出售卖目录**——day 是最小售卖单位，试用走 Track A 与赠额（ADR-0037）。本文 §3.1「闲时 0 计费」与卡时四档价目自即日起读作**内部成本/定价基准**，不再是对客售卖单位；控制台 Billing 页仍渲染卡时价目表（基准价可见），部署向导的 metered 选项去留待后端拍板。

---

## 1. 决策总览

| 决策 | v1.0 | v1.1 补丁 | 关键理由 |
|------|------|-----------|----------|
| Q1 ICP | A 口碑池 → B 主营收 → C 客单价天花板 | **不动** | 漏斗已定 |
| Q2 价值指标 | 不卖 Token，卖独占 Deployment + 训练闭环 | **不动** | 投资备忘录认可真壁垒=审计证明 |
| Q3 计费锚点 | 订阅含独占小时 + 超额按卡型秒 + 闲时0计费 | **调包量保毛利** | v1.0 `299/60h` 满跑毛利仅13.3%，必改 |
| Q4 训练 | 推理包与训练池分离，首单含 | **不动** | — |
| Q5 免费层 | 10h/月 + 不优先 | **加余量竞价** | v1.0 账面 `5万×10h×4.32=216万/月` 会猝死 |
| Q6 VPC | SaaS底座 + 25-40万区间 + 专属池1.3x | **加边界白皮书约束** | 防 SI 化 |

**一句话定位不变**：账单写 `独占算力小时·构件收敛`，不写 `tokens`。（2026-09-25：原话术「数据未离域」已停用，见文首边界修订。）

---

## 2. 客户分段与 JTBD

### 2.1 A — Independent Developer（Reach）
- **画像**: 1-2人，>5万活跃，99%不货币化
- **JTBD**: 发个可分享 endpoint 证明会训推
- **策略**: 余量竞价换口碑，严格防薅

### 2.2 B — Applied AI Team（主营收）★
- **画像**: 3-15人垂类 SaaS（客服/法律/医疗/教育/电商），私有数据 1k-100k 行，需 `Dataset→LoRA/SFT→ModelVersion(fine_tune)→Deployment→/v1/*`
- **JTBD**: 准确率+5% = 续费，数据不能给巨头，雇不起运维
- **赢法**: 比私有模型 ROI，不比 token 单价

### 2.3 C — Delivery Studio（客单价天花板）
- **画像**: 3-15人服务团队，给国央企/金融/政务交付，200-500k/项目，构件（权重/数据集/检查点）留在客户侧（2026-09-25：节点落位只兑现构件收敛，流量不在此列），向甲方转售
- **赢法**: 卖边界不卖人天，SaaS 续费化项目制

### 2.4 漏斗 A→B→C

```
A 免费池（余量竞价） --10h体验闭环--> B 399/90 订阅 --长出私有模型--> C VPC 项目（转售）
```

---

## 3. 定价结构

### 3.1 计费原语

- **独占算力小时（Exclusive GPU Hours）**: `gpuType × gpuCount × seconds` 按 `pricePerSecondCny` 折算，展示为“等效 4090 小时”，明细保留真实卡型。
  - 基准（`mock/db.ts#GPU_CATALOG`）: `4090-24G ¥0.0012/s (¥4.32/时)` / `A100-40G ¥0.0034/s` / `H20-96G ¥0.0089/s`
  - 折算：1h H20 = 7.42h 4090 等效
- **闲时 0 计费**: `idle→scaling_down→scaled_to_zero`（`idleTimeoutSeconds` 300）后不计费，账单显式 `运行 Xh / 闲置 Yh 未计费`
- **隔离可审计**（原「数据未离域」，2026-09-25 停用）: 账单与 `orgId` 硬隔离绑定，可审计

### 3.2 阶梯订阅（B 为主）— v1.1 核心改动

| 档位 | 月费 | **含独占算力（4090等效）** | 含 Deployment | 含训练 | 调度 | 毛利（满跑） |
|------|------|----------------------------|---------------|--------|------|--------------|
| **Free** | ¥0 | **10h/月（余量竞价）** | 1 | 1次 LoRA/90天 | **Spot 不优先** | — |
| **Starter** | **¥399**（早鸟¥299限前50） | **40h** | 2 | 1次 SFT | 标准 | **56.7%**（成本172.8） |
| **Growth** | **¥899** | **90h** | 5 | 3次 SFT | 优先 1.1s | **56.8%**（成本388.8） |
| **Scale** | **¥1999** | **200h** | 10 | 6次 + 专属队列 | 优先+预留 | **56.8%**（成本864） |
| *Enterprise* | 询价 | 定制 | 定制 | 定制 | 预留池 | — |

> **v1.0→v1.1 变更**：`299/60h(13.3%)→399/40h(56.7%)`、`799/200h→899/90h`、`1999/600h(负毛利)→1999/200h`。60h/200h/600h 按 4.32/h 满跑必亏，v1.1 按导师 `>55%` 红线重算 `小时=价格×0.45/4.32`。上线前50家挂 299 早鸟保转化，50家后切 399 保命。
- **超额**: 按真实卡型 `pricePerSecondCny` 计，折算等效小时。`scaled_to_zero` 后月均有效 15-25h 的用户实际毛利 64-78%，跑满用户由超额回收利润。
- **量化优惠**: 不另行打折，靠 `sizing/plan` 自动选小卡省小时数体现。

### 3.3 训练单计（不动）

- 与推理池分离，首单含；超额 `LoRA ¥1.5/百万 tokens / 全参 ¥12/百万`，`POST /billing/training/estimate` 返回 `{ estimatedDataTokens, estimatedGpuSeconds, gpuType, costBreakdown }`

### 3.4 VPC 边界（C）— 加约束

- **SaaS 底座**: 必选 Growth 及以上
- **项目费**: **25-40万区间，标准包30万**（VPC 打通 + 边界审计包 + 培训），复杂度加价
- **新增约束（防 SI 化）**：**只卖边界白皮书+标准 Helm Chart+审计探针，不接 prompt 调优/数据标注/业务代码**，超出甩给 Studio（20%返点+差价归 Studio）
- **专属池**: `VPC-Exclusive` 1.3x（H20 ¥0.0115/s），年维保 15%

### 3.5 免费层风控 — v1.1 重写

- **余量竞价 Spot**：仅在付费池 `pool/state = idle` 时放行 Free 任务；**并发硬顶50 + 日切2h/天 + 月10h**，超日切当日 `429 Retry-After` 排至次日
- **准入**：必绑企业邮箱或预授权¥1验证，90天过期，`sha256Hex` 去重
- **成本**：`50×720h×4.32×15%利用率≈2.3万/月`，压至备忘录阈值 `≤3万`，原 v1.0 `5万×10h` 的 216万为满跑理论极值，真实按 Spot 坍缩

---

## 4. 为什么能卖过 200 元 Coding Plan

| 200元 Plan 卖什么 | 我们卖什么 | 客户怎么算账 |
|-------------------|------------|--------------|
| 别人的智能（公共模型 prompt） | 自己的模型（私有 SFT 权重 + 独占 Deployment） | prompt 75% 卡住，SFT 75%→84%，多一次续费2万，省100元 token 无意义 |
| 共享池 token | 独占卡时=独占资源证明（原「数据未离域」，2026-09-25 停用） | 法务要求数据不出域时，只有形态 (a) 客户边界数据平面（未构建）或形态 (b) 私有化部署许可（按环境年）能兑现 |
| prompt 玄学 | `14家族检测→sizing/plan→9状态→/v1/*` + `outputVersionId 血缘回滚` | 自建8000/月+3天踩坑 vs 我们399 |

**真/伪壁垒（采纳备忘录）**：`1.1s BlobCache/9状态机` = 伪（6个月抹平）；**真 = 账单即审计证明 + 权重血缘/评测集/回滚不可迁移**（迁移成本>5万，对冲¥2/h价差）。**话术禁令**：不说“比硅基便宜X%”，说“1天从数据集到 endpoint，准5个点”。

---

## 5. 前后端实现设计

### 5.1 后端（`F:/InferenceAndTrain`）

- **订阅表 `subscriptions`**: `tier, includedGpuSecondsEquiv(40/90/200h), priority(low/standard/high)`，v1.1 小时数按新表
- **用量表 `usage_ledger`**: 追加 `billingMode(spot/on_demand)`, `equiv4090Seconds`，`scaled_to_zero` 不写入
- **接口**:
  - `GET /billing/subscription` / `POST /checkout` / `POST /cancel`
  - `GET /billing/inference/usage` 返回 `gpuSeconds + equiv + idleSavings`
  - `POST /billing/training/estimate` 返回 `estimatedDataTokens + estimatedGpuSeconds + gpuType`
  - `GET /gpu/catalog` 追加 `equivFactor4090`
  - `GET /pool/state` 追加 `poolType(public/vpc_exclusive/spot)`，`GET /queue/state` 追加 `priorityPosition`
- **调度**: Free 权重调低 + Spot 余量放行；超 10h/月或 2h/天 `409 QUOTA_EXCEEDED`
- **VPC**: `vpc_boundaries` 表 + `POST /orgs/:id/vpc-boundary`，合同约束写入交付文档
- **OpenAPI**: 追加 `Subscription, UsageLedger, VpcBoundary`，`sizing/plan` 加 `equiv4090SecondsPreview`

### 5.2 前端（`F:/InferenceFrontEnd`）

- **定价页**（`Billing.tsx` + `PricingRow.tsx`）: 四档新小时数，早鸟角标 `前50 ¥299`，副标题只写 `闲时0计费` —— 不得再带「数据未离域」（2026-09-25 边界修订）
- **账单**: `运行 38.2h / 包内 40h / 闲置 288h 未计费` + `Spot 2.3万/月` 指标
- **状态机**: 9 Badge 旁优先级角标（Free 黄点 Spot）
- **Mock**: `GPU_CATALOG` 加 `equivFactor4090`，`mlops.ts` 返回新结构，`seed.ts` 预置 40/90/200h 订阅
- **其他**: `frontend-contract.md` §8 重写为 399/90 体系，`src/lib/resources/billing.ts` `getBillingRollup` 支持 `equiv`

---

## 6. 运营与指标 — 按备忘录阈值

- **A→B 转化**: Free 90天 ≥8%
- **B 首单闭环**: Starter 首月 SFT ≥60%
- **超额率**: Starter 月超额 ≥30%
- **🛠️ 导师红线**: **Unit Gross Margin after Infra >55%**（v1.0 35% 作废，未达标自动切 399/40h）
- **🦈 VC 红线**: **B类 NDR >130%**（新增，证明私有模型随业务非线性增算力）
- **防薅**: Free Spot 月成本 ≤3万（v1.0 225万作废）

---

## 7. 非目标与后续

- **不做**: Token 批发价战、纯项目制定制、不做 Compute Credits 抽象（等 NDR>130% 后再包装为 AI-Native CI/CD Pipeline 冲 PS 15x）
- **后续可议**: Credits、长文本阶梯、Batch 5折

---

## 8. v1.0→v1.1 变更日志（对应投资备忘录）

| 位置 | v1.0 | v1.1 | 依据 |
|------|------|------|------|
| §3.2 订阅表 | 299/60h, 799/200h, 1999/600h | **399/40h, 899/90h, 1999/200h**（早鸟299） | 备忘录毛利13.3%必亏，>55%红线重算 |
| §3.5 Free | 10h硬顶+GitHub | **Spot余量+日切2h+并发50+企业邮箱** | 216万/月理论值压至3万 |
| §4 壁垒 | BlobCache/9状态 | **真=审计证明+血缘不可迁移** | 备忘录真/伪判定 |
| §3.4 VPC | 25-40万 | **加“只卖边界，定制甩给Studio”** | 防 SI 化 |
| §6 指标 | 毛利≥35% | **毛利>55%, NDR>130%** | 备忘录双红线 |
| 全文 | 含 48h MVP | **删除** | 项目近完工，作废 |

*本文为 Grilling 定版 v1.1，后续 PR 以此为验收基准。*
