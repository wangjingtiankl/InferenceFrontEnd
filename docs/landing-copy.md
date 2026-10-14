---
doc-type: reference-index
status: living — the editing rules for landing copy + the source of every published claim
paths-scope: frontend
last-verified: 2026-10-14
verified-against: 39e0af4ab06b86444aa5e42436de6ffc03adbd65
---

# Landing copy policy

落地页文案的编辑规则与已公布声明的口径来源。文案本体在 `src/locales/en.json` / `src/locales/zh.json` 的 `landing.*`，结构与门控在 `src/pages/Landing.tsx`。改任何 landing 文案前先读这一页。

## 1. 编辑规则

1. **每段一个主张**：一段只承担一个卖点；标题、副标题、正文之间不许互相复述（副标题不许回声标题）。
2. **主张挂实证**：每个主张后必须跟一个怀疑者能自己验证的东西——数字、控制台里看得见的行为、或可运行的命令。无数字的裸 claim（"秒级就绪"这类）视为欠账。
3. **同一主张只出现两次**：归属段 + 最多一个"条款/对比"位，其余一律删。
4. **删重复，不删事实**：可读性靠拆句（FAQ 答案容器用 `whitespace-pre-line` 保住换行），不靠砍条件、边界与数字。
5. **口径句不可压缩**：计费规则、赠额条款、法务措辞按原文保留——压缩它们会直接变成虚假声称（见 §2 的反例）。
6. **单一目标**：全页 CTA 只指向注册（自助）或微信（项目制），不出现第二个主目标。
7. **入口动词按物件分权**：底座权重一律写「导入 / 粘贴 ModelScope 链接」（禁「上传权重 / 拖入权重 / Upload weights」）；「上传」只用于租户自有小件（LoRA 适配器、数据集）。依据后端仓 ADR-0045 决策 1/3。
8. **家族数只认 openapi**：「模型家族数」口径 = `openapi.yaml` 的 detection family enum（13 个具名 + `other`）；landing 不得再写 `GPT-OSS` 或「14 个家族」。

### 当前主张分配（改结构时同步更新）

| 段 | 唯一主张 | 实证 |
|---|---|---|
| hero | 粘贴 ModelScope 链接导入 → 得到 API（一行 curl） | 演示卡 + `CURL_SNIPPET` |
| hero 徽章 | 兼容 OpenAI / Anthropic · 数据按组织隔离 · 模型与数据归属你（实际徽章就是 hero NOTES 的 4 项） | `/v1/messages` 在 openapi 里；「粘贴 ModelScope 链接导入」另有 2 个存活位：`how.s1Desc`（流程步骤）与 `faq.a7`（条款位），全页以此为限。**2026-10-12 改写（gh #198）**：两位的「训练前先 Pin 到存储」措辞去掉——未钉存的 hub 底座现在也能训练（后端给了训练腿同源的 hub 拉取腿），改为「链接即可部署与训练」；Pin 仍是可选动作（字节入桶）。依据：后端 `docs/adr/0026` 的「Training Hub Leg」补记 + `docs/api-contract.md §8.6`；`training-lifecycle.BASE_VERSION_NOT_STAGED` 已从错误码表删除 |
| 公告栏（兜底文案） | 首充等额赠送（上限 ¥50）——公告板有置顶条目时此句不渲染（`GET /announcements` 动态内容优先，见 frontend-contract.md §17） | §3 |
| trust 条 | 适配器与已 Pin 版本可带走（钦定差异化，勿搬动） | 随时下载；FAQ q4 |
| features | 一条链跑完：识别 → 选卡 → 版本 → 接口 → 缓存 → 可覆盖 | 两大瓦片 = 标注 Simulated 的示意图（`landing.bento.demoNote`：卡型相对成本条 / v1→v2 差异，待补实测数字）；四小瓦片 = `strips.tsx` 切片证物；段副标题已删（不再逐条复读） |
| delivery | 从报价到验收：报告即验收 + 对公发票 + 私有化许可 | 合同订单路径；`b1` 只讲**按项目归集**（控制台项目页资金汇总 + 可导出的交付清单）——2026-10-14 起「按训练作业计费」的一半移交 pricing·按次卡，同一主张不两处占位（§1 规则 3） |
| pricing | 花之前先看到价格（专属端点包时档位） | ADR-0041（后端仓 docs/adr） |
| pricing·按次两卡 | 训练按作业、评测按次提交，从组织预付余额扣——不用先包端点（`PerUseCard`，与包时卡同款卡面并排成三张；大字号位给计费单位「按作业/按次」而非金额） | 控制台可核：`billing.estimate.*` 预估卡 + `billing.evalCharges.*` 每次一行；形态依据 = 后端 ADR-0049（作业报价）/ ADR-0050（评测档位与结算），**只借形态不借数**，见 §2 按次条 |
| calc（gh #189） | 同容量下，自己拼链路的月成本约是专属端点档的 N 倍——成本只作佐证，主张仍是省心/全流程 | 假设块 `src/lib/tcoCalculator.ts` + `docs/landing-calculator.md` |
| pricing·邀请奖励条 | 邀请好友：首充到账满 7 天且无退款后，双方各得 ¥20 赠送额度（90 天有效） | ADR-0042；控制台「用量与账单」ReferralCard 同口径 |
| compare | 三条分界线：前两条控制台可验，第三条是合同承诺 | 闲置+运维已并成一行（成本量化归计算器，副标题末句指路）；运维/闲置/组织隔离控制台可核，私有化与验收为合同承诺 |
| faq | 接入前必读（边界诚实） | a2 的三段 |
| cta | 开始用（结果型 CTA） | 可跑的 curl |
| 证明位 → 用例位 | 这些事做得到：六条**具体** use case（电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 客户模型交付 / 内部换掉公共 API），每条 = 行业标签 + 任务名 + 配方一句 + 脚注「拿到手 · 产物」，全部对应控制台真实流程，不引述任何客户 | `USE_CASES`（见 `src/pages/landing/content.ts`；新增用例先核对既有流程）；每条另配「示例输入 → 示例输出」（`uc*In/uc*Out`，只演示行为口径、不带任何指标）+ 包月起价行（`landing.proof.priceFrom`，数值 = 24G 包月 ¥2,433.61 取整，链到公开页 `/calculator`） |

## 2. 声称必须与计费口径一致

**总口径是 ADR-0041（2026-09-29）定价，Track A 已由 ADR-0046（2026-10-10）退役**：card-hour 已降级为内部成本单位。**服务面只卖一样**——Track B 专属端点包天/周/月/季一价全包（期内常驻保温）。训练与评测不在这个断言里：它们是 ADR-0049/0050 的**按作业/按次**形态（见下「按次线」），ADR-0036 决策 1 的「无 per-job 产品」对推理仍然成立，训练与评测是它的豁免。共享目录模型按 token 的售卖线（含 `GET /catalog`、`catalog_tokens` 计量与 `catalog_token` 账单行）连同其页面/导航/文案一并删除，landing 不得再出现按 token 计费口径。改文案前逐条对照：

- **Track B（包时全包）**：档位价 = source 卡时成本 × 窗口 × 时长档乘数（day 1.8 / week 1.4 / month 1.3 / quarter 1.15，越久越低）。**console 的价目面一律读活端点 `GET /deployments/reserved/packages`**（`Billing.tsx` / `StepDeployConfig.tsx`），**公开落地页**读同一张表的静态镜像 `src/lib/reservedPackages.ts`（未登录调不到控制面）；`src/lib/gpuBands.ts` 的卡时费率是 operator-only 台账，**不是**档位价基准。条款以 `landing.pricing.tierNote` 为准（期内常驻保温、到期前可续费）。
- **按次线（训练与评测 · 2026-10-14 上价格页）**：卖第二种买法，不卖第二种价。后端 ADR-0049 定的是**形态**——`price = rate(model_tier) × dataset_tokens × epochs + floor`、提交即锁价、交付才结算——但 rate 与 floor 本身仍是待校准样本的独立决定；ADR-0050 的评测档位表（`GET /api/eval/tiers`）按设计今日为空，`POST /api/eval/quote` 无实测即 422 `eval.QUOTE_UNAVAILABLE`（「无档可买」是产品状态不是故障）。所以：**landing 不得出现任何训练/评测的金额或单价**，也不得写「只为交付付费」「锁定报价」「包时端点内训练免计量」——这三条后端已裁定、前端未接（`src/lib/resources/training.ts` 至今不调 `/api/training/quote`，控制台只有 `billing.estimate.*` 的「未计费」预估卡），写上去就是虚假声称。按次的可核实证只有两处：预估卡与评测费用行，都在控制台「用量与账单」页——三张卡下方那一行 `perUse.terms` 是这条口径的唯一条款位，卡内不再各自复述。
- **按卡时 metered 路径（仅控制台 · operator-only）**：`pricing.billingRule`（Billing 页与 GPU 选卡）+ 法务条款 `src/pages/legal.tsx`。ADR-0041 已把按小时端点移出售卖目录；**去留已定（gh #188 第 4 条，2026-10-10）：保持 operator-only 内部路径**——向导 `billingChoice` 的 metered 选项仍由 `GET /deployments/metered-eligibility` 门控、非 operator 隐藏；法务条款已删客户向「按秒计费（含空闲保活）」改为专属端点包时一价。**landing 与法务不得再以 metered 为口径来源**。残余待决见 §5。

已修的反例：hero 徽章曾写 "No idle fee / 空闲不花钱"，与 "idle inside the window billed" 直接冲突。**2026-10-03 起「缩容到零 ¥0」口号系整体退役**——它是 ADR-0036 按卡时时代的用户承诺；Track B 期内常驻保温，用户侧不存在「端点空闲归零」。**按 token 计费的口号（「按 token 计费，不用不花钱」）随 Track A 于 ADR-0046 一并退役**——landing 价格段今日只承载两件事：专属端点包时一价，与按次的训练/评测**形态**（后者不给任何金额，见上「按次线」）。**任何价格或计费类声称，先在上列来源找到依据再写。**

**算账页（gh #189，2026-10-10 作落地页 06 节落地；2026-10-11 拆为独立公开页 `/calculator`，落地页只留 `#pricing` 卡内的三行示例账 + 入口，两处数字同源于 `monthlyComparison`）**：页上的对照只有两列 ——「自建」与「我们」。**不出现任何第三方的产品名或单价表**（竞品只做功能与定位的定性对比）。自建侧六项全是读者可复算的行业口径（主流 GPU 云同档按需月租、0.25 FTE、人日单价），不是我们的内部成本；内部卡时费率与 source 成本仍是 operator-only，绝不入前端，档位窗口秒数与乘数也不进 bundle（价 ÷ 窗口 ÷ 乘数可反推 source 成本）。结论句固定在「差额在运维人力与闲置卡时」，**不得改写为「最便宜」或任何竞品比价**。细节与两处待裁定项（档位映射规则、自建六项基准）：`docs/landing-calculator.md`。

## 3. 押金门控赠送（ADR-0042；无条件注册赠额已于 2026-09-30 退休）

**没有注册即送**。赠送额度只在已证明支付意愿之后出现，两条产品线：

| 事实 | 值 | 来源（后端仓 F:/InferenceAndTrain） |
|---|---|---|
| 首充赠送 | 首次充值等额加送，上限 ¥50（`min(充值额, 5000 分)`），每组织一次 | FIRST_TOPUP_BONUS_CAP_CENTS，billing-reconcile |
| 邀请奖励 | 被邀人首充到账满 7 天且无退款后，双方各 ¥20 | REFERRAL_GRANT_CENTS / REFERRAL_REWARD_AGE_DAYS |
| 有效期 | 90 天 | DEPOSIT_GRANT_VALIDITY_DAYS |
| 发放时点 | 充值到账时由 reconcile sweep 发放；邀请码在首次认证交互绑定 | ADR-0042 决策 2/3；前端 `src/components/ReferralBind.tsx` |
| 性质 | 平台赠送，非充值余额；先用先抵扣、到期失效、不退款、不进发票；充值退款作废存活赠额 | ADR-0037 决策 6 / ADR-0042 决策 4 |

写作约束：

- 写"**赠送额度 / platform credit**"，不写"送钱"（会被读成现金或抵现）。
- **不许写"注册即送"**——赠额与首充绑定，文案必须让"先充值"先于"赠送"出现（`landing.pricing.giftNote`（定价卡下方平台级条款）是参照）。
- 上限（¥50 / ¥20）与有效期（90 天）必须紧邻金额出现。
- 邀请文案必须说清账龄条件："首充到账满 7 天且无退款后双方各得"——少任何一半都是误导。
- 邀请主张在 landing 的归属段是 pricing 卡下的邀请奖励条（2026-10-07 起，`landing.referral.*`）；`pricing.giftNote` 内的半句降为条款回声，全页以这两处为限（§1 规则 3）。
- ADR-0042 保留了这条渠道的关停讨论：若退款/邀请侧再出问题，landing 里的赠送文案同步删，并清理 `src/lib/acquisition.ts` 的归因入口与 `?ref=` 捕获。

## 4. 结构与固定件

- `landing.trust.*`：可带走的是我们托管过的物件（LoRA 适配器 + 已 Pin 版本）；底座权重（MS 链接版）字节从不落我们这里，无「我们的副本」可下。此条是钦定差异化，置顶一句话，不要在其他段重复。现渲染在 hero 底部 NOTES 标尺格（AT 可见）+ FAQ q4/a4，CTA 事实条不再承载。
- 证明位（2026-10-04 用例形态）：判据「**买家只为结果买单**」——引述（无客户可引，编造即广告法红线）与真诚姿态（复算位 5185082 / 招募位，先后被否）都不构成购买理由；抽象能力分类也不算 use case（被否一版）。改为**具体 use-case 合集**：六条场景卡（电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 客户模型交付 / 内部换掉公共 API），每条 = mono 行业标签（ICP 身份匹配入口）+ serif 任务名 + 配方一句（谁/什么数据/训什么/接到哪）+ mono 脚注「拿到手 · 具体产物」。**能力声称必须对应产品既有流程**（导入底座/数据集上传/LoRA SFT/评测/部署/版本切换/适配器导出），新增用例先核对流程再写；属他段的差异化（权重可带走/报告即验收/专属端点包时）只作脚注回声，不展开（同一主张 ≤2 次规则）。客户带/引述/指标管道整体退场，回填操作见下一条**回填指南**。`src/i18n/locale.test.ts` 守 key 对称；账单词汇不得回退到 §2 已退役口径。
- **用例优先级（2026-10-12 重判，gh #201；权威口径在后端 `docs/product.md` §3/§5 与 ADR-0024 amendment 2026-10-12）**：渠道顺序 = **C/C′ → B → A2**（A1 不服务）。当前 `uc1–uc6` 的渲染序 = 电商 / 保险 / 政务 / 法务 / **交付** / 内部换 API——主航道那条卡（uc5 客户专属模型交付）排在最后一位，与判据相反。重排要同时改两份 locale 的 key 编号与 `UseCaseDirectory` 的目录序（受「节号 × 卡号择一」约束），是一次页面决定，本次只把口径记录在案，不动渲染。
- **uc6「换掉公共 API」的卖法**：这条不得写成「比调公共 API 便宜」。每卡 token 吞吐从未实测（后端 `docs/product.md` §O5 第 3 条），API 账单比较在测出来之前不可公布；涨价叙事下这条卡的正当理由是**价格确定性**——包时价固定，供应商重新定价打不到你——是价格结构不是价格水平。§2 的比价禁句继续生效。
- **uc4/uc6 的「不出域」措辞待裁决**：uc4 脚注「数据不出域的私有端点」、uc4 desc「语料不出组织」、uc6 desc「语料不能出门」按 ADR-0039 是数据/流量口径——专属端点今日可背书的是**物件**（权重/数据集/语料的存放与移交），请求路径仍过平台网关，只有指名交付形态（form (b) 私有化部署）才可为「流量不出平台」背书。本仓不在后端守卫的扫描范围内（`F:/InferenceAndTrain/test/sovereignty-claims.test.ts` 只扫 `F:/InferenceAndTrain/docs/product.md`、`F:/InferenceAndTrain/docs/api-contract.md`、`F:/InferenceAndTrain/CONTEXT.md` 与两份 runbook），所以这类措辞无守卫——改措辞前先开守卫，别靠人记。
- **证明位回填指南**（第一条真实客户授权到位时照此操作；历史版式与素材形态都在 git 里，不用考古）：
  ① **版式来源**——`ba4fede` = 模拟授权完整版（客户带瓦片 + 运营指标大数 + 引述 ×3，作者与客户带交叉引用），照抄结构、只换素材；`5185082` = 空置管道版（`CUSTOMERS`/`PROOF_ITEMS` 非空才渲染对应子块），适合只回填引述、不动版面；
  ② **素材形态**——客户带 `{ name, vertical }`（行业子标签必需，垂类买家靠它做身份匹配，比品牌名重要）；引述 `{ quoteKey, authorKey, roleKey, metricKey }` 中英各一份，作者与客户带名字交叉引用、一句以内、不带页面他处已出现的数字；运营大数（团队数/日均 tokens/可用性）必须先有**真实计数来源**（公开统计端点或运营事实），口径写进 §1 主张分配表——没有来源就继续不渲染；
  ③ **红线**——未授权署名/引述一律不得上线（广告法）；交付商类保持匿名（客户关系是商业机密）；`ba4fede` 里的指标值（48 团队/1.4B/99.97%）是模拟占位，绝不能随版式一起照抄；
  ④ **别走回头路**——真诚姿态（「别信文案自己复算」的复算位、「前 10 家条件好谈」的招募位）已被判据否掉：买家只为结果买单，回填后的证明位仍然只放「谁 + 用出了什么结果」；
  ⑤ 回填后跑 `pnpm verify` 与 `pnpm check:docs`（locale key 对称 + 文档戳新鲜度）。
- **大瓦片素材（2026-10-10 决定）**：bento 两大瓦片保持**示意图 + `landing.bento.demoNote`「Simulated」标注**。曾评估用真实控制台截图替换（mock 下 8 张 1120×700@2x、中文/英文 × 亮/暗），因取景裁切与叙事匹配不达标被否——素材维持示意形态，`public/shots/` 不存在；如再启动，素材必须无半截文本/被裁边框，且与瓦片主张一一对应。
- **合规徽章行**：`landing.delivery.comp*` 只挂既有能力（私有化许可 / 对公发票）。**等保（MLPS 三级）不出现**——未做认证，2026-10-10 决定删除占位徽章；任何合规主张进页面前先有资质文件。
- **2026-10-11 回滚三项（左右截图对照后裁决）**：① hero 恢复原状——CTA 回到三动作（注册主按钮 + 「观看演示」+ 「接项目？微信咨询」文字链），「观看演示」重新打开 `DemoVideoModal`（页脚 Resources 入口同时在），副标题恢复「…（≤14B 底座）：导入、评测、上线都在一处——权重始终是你的。」（两份 `index.html` 的 description/og:description 同步还原），彗星纹理层 `StreamAmbience` 与 `late.css` 的 `.stream-*` 一并恢复；② how 撤销回程闭环线与 `landing.how.loopNote`，步骤角标 01–04 恢复；③ pricing 撤销「卡带宽×时长」价目表（`landing.pricing.table*` 删除）与 `tierNote` 句读改写。**仍保留**：等保徽章不出现、compare 闲置+运维合并行、用例示例输入/输出与起价行、features 段副标题删除与瓦片/水印卡号删除（节号 × 卡号择一）。
- `CURL_SNIPPET`：hero 复制按钮与 CTA 段共用的单一来源。host 取线上单 host，且**路径必须带 `/api` 前缀**（`https://togence.com/api/v1/chat/completions`——裸 `/v1/*` 命中控制台 SPA `file_server`，POST 返 405，复制出的命令不可运行）；`model` 是**部署名**而非模型 id。`public/brand/og-card{,-en}.html` 与两份 `index.html` 的 `og:image:alt` 逐字镜像此命令，改 host 必须五处同改并重出 OG 卡（`public/og-card{,-en}.png`）。
- **网页 head 是副标题的第二份拷贝**：`index.html` / `en/index.html` 的 `meta description` 与 `og:description` 逐字等于对应语言的 `landing.hero.subtitle`——改副标题必须同步这两处，否则搜索摘要与分享卡仍带旧口径；OG 卡 `public/brand/og-card{,-en}.html`（→ `public/og-card{,-en}.png`）只镜像 hero title1/title2 + curl 命令，副标题不在其中（只有改标题/curl 才需重出卡）。
- hero 指标位（曾为 `landing.hero.metrics.deploy10x`「Repeat deploys in seconds」）已随 `efdca2d`（2026-10-01）删除，现无裸指标 claim；证明段见上「证明位 → 用例位」。

## 5. 验证

    pnpm typecheck && npx vitest run    # src/i18n/locale.test.ts 守 en/zh key 对称与非空值
    pnpm check:tokens
    VITE_MOCK=true npx vite --port 5199  # 再用 agent-browser 走：390px 公告栏=pinned 公告（mock seed 同为 ¥50 口径；空板时回退本表兜底文案）、
                                         # hero 徽章单行不截断、FAQ a2 三段、复制出的 curl 可跑

## gh #188 进展（2026-10-10）

① **证明段素材** — 版式已改为用例目录（`USE_CASES`，见 §1/§4），无客户引述可填；真实客户授权到位后再按 §4 回填指南处理，不阻塞上线。
② **`landing.hero.metrics.deploy10x`** — 指标已删除（`efdca2d` 2026-10-01），无遗留裸 claim。
③ **线上 API host** — `https://togence.com/api/v1/*` 实测可用（未带 key → 401 `api-keys.KEY_MISSING`；`GET /api/announcements` → 200）；落地页/OG 的 curl 已从漏 `/api` 的旧路径（POST → 405 命中 SPA）修正为 `/api/v1`，五处同源 + OG 卡重出。
④ **向导 metered 与法务** — 决定保持 operator-only 内部路径（见 §2）；`src/pages/legal.tsx` 已删客户向「按秒计费（含空闲保活）」，改为专属端点包时一价。

**卡时单价全面收敛（2026-10-10 三度续办）**：内部卡时表不是客户面价格（ADR-0041 scoped ADR-0036 头部；后端 issue 11 亦把费率字段移出租户面响应）。前端已把**全部租户面卡时显示**按 `GET /deployments/metered-eligibility` 门控（fail-closed）——`pricing.billingRule`、Billing 档位单价表（`Billing.tsx`）、`GpuSelectCards` 档位卡时价 + `bandNote`、`StepSizing` GPU 选项卡时价、`QuoteForm` 卡时月度报价、钱包文案；`src/lib/gpuBands.ts` 头注改为「internal cost ledger」。实测：租户面 Billing 与部署向导 GPU 选择器已无 `/卡片小时`，operator 仍有。

**gh #192 已实现并把价格面接回来（2026-10-10 四度续办）**：后端新增 `GET /api/deployments/reserved/packages`（4 档 × 4 时长的 CNY 包价，与购买**同一条算式**，preview ≡ 实扣 `paidCents`；`gpuType` 按卡型收窄到所属档、`gpuCount` 按卡数定价；未定价 gpuType → 400；路由声明在 `/deployments/:deploymentId` 之前；openapi + `F:/InferenceAndTrain/docs/api-contract.md` 同步；`F:/InferenceAndTrain/test/reserved-endpoints.test.ts` 覆盖量表=实扣与不泄露 source cost）。

前端据表恢复租户面价格：
- `Billing` 价格面 = 档位 × 时长包价表（实测 24G：¥81.22 / ¥442.18 / ¥1,759.68 / ¥4,669.92，与落地页「¥81 起」口径一致），operator 仍看内部卡时台账；页脚口径改为 `pricing.packageRule`；
- 部署向导第 4 步显示所选 **卡型 × 卡数 × 时长** 包价（实测 24G 周/月/季 = ¥442.18 / ¥1,759.68 / ¥4,669.92；3 卡季付 ¥14,009.76 —— 均由后端算出，前端不复算）；
- 第 3 步 `QuoteForm` 保留 ADR-0036 月度估算（公开面：月度总额 + 计费 GPU 小时），只隐藏「按档位公开卡片小时单价计费」一行 —— 三度续办的 `return null` 属过度收敛，已改回；
- `/sizing/quote` **未改动**：ADR-0036 §65、`docs/product.md` §2、`F:/InferenceAndTrain/docs/api-contract.md` §8.1 都把它记为租户面成本透明面，且它返回的是月度总额与计费 GPU 小时（非单价），故与 #192 里「门控为 operator」的备选建议不同 —— 已在 issue 上说明。

门：后端 `tsc` + `F:/InferenceAndTrain/test/reserved-endpoints.test.ts`（17/17）；前端 `pnpm typecheck` / `check:docs` / `lint` / `sync:openapi:check` / `npx vitest run`（50 文件 385 用例）全绿。
