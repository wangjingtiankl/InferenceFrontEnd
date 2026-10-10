---
doc-type: reference-index
status: living — the editing rules for landing copy + the source of every published claim
paths-scope: frontend
last-verified: 2026-10-07
verified-against: 1b638e7f90358354177d9bf3bdc33124152e45d6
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

### 当前主张分配（改结构时同步更新）

| 段 | 唯一主张 | 实证 |
|---|---|---|
| hero | 粘贴 ModelScope 链接导入 → 得到 API（一行 curl） | 演示卡 + `CURL_SNIPPET` |
| hero 徽章 | 兼容 OpenAI / Anthropic · 数据按组织隔离 · 模型与数据归属你 | `/v1/messages` 在 openapi 里 |
| 公告栏（兜底文案） | 首充等额赠送（上限 ¥50）——公告板有置顶条目时此句不渲染（`GET /announcements` 动态内容优先，见 frontend-contract.md §17） | §3 |
| trust 条 | 适配器与已 Pin 版本可带走（钦定差异化，勿搬动） | 随时下载；FAQ q4 |
| features | 一条链跑完：识别 → 选卡 → 版本 → 接口 → 缓存 → 可覆盖 | 待补实测数字 |
| delivery | 从报价到验收：报告即验收 + 对公发票 + 私有化许可 | 合同订单路径 |
| pricing | 花之前先看到价格（两卡双轨：目录按 token + 专属端点包时档位） | ADR-0041（后端仓 docs/adr）；价目占位表 `MODEL_PRICE_ROWS` |
| pricing·邀请奖励条 | 邀请好友：首充到账满 7 天且无退款后，双方各得 ¥20 赠送额度（90 天有效） | ADR-0042；控制台「用量与账单」ReferralCard 同口径 |
| compare | 三条分界线：前两条控制台可验，第三条是合同承诺 | 控制台可见 vs 合同 |
| faq | 接入前必读（边界诚实） | a2 的三段 |
| cta | 开始用（结果型 CTA） | 可跑的 curl |
| 证明位 → 用例位 | 这些事做得到：六条**具体** use case（电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 客户模型交付 / 内部换掉公共 API），每条 = 行业标签 + 任务名 + 配方一句 + 脚注「拿到手 · 产物」，全部对应控制台真实流程，不引述任何客户 | `USE_CASES`（见 `Landing.tsx` 文件头；新增用例先核对既有流程） |

## 2. 声称必须与计费口径一致

**总口径是 ADR-0041（2026-09-29）双轨定价**：card-hour 已降级为内部成本单位，平台只卖两样——Track A 目录模型按 token（走量线）、Track B 专属端点包天/周/月/季一价全包（利润线，期内常驻保温）。改文案前逐条对照：

- **Track A（按 token）**：`GET /catalog` 的 `perMillionTokensCents`（¥1.0/百万 token 起）；输入/输出分价与上下文窗口尚未公布，价目表占位 `MODEL_PRICE_ROWS`（`Landing.tsx` 文件头登记，目录上线必须回填）。目录成员即热集，冷启动不出现在调用路径上（对 Track A，冷启动只体现为目录上架时间）。
- **Track B（包时全包）**：档位基准价 `src/lib/gpuBands.ts` × 时长档乘数（day 1.8 / week 1.4 / month 1.3 / quarter 1.15，越久越低）；条款以 `landing.pricing.tierNote` 为准（期内常驻保温、到期前可续费）。
- **按卡时 metered 路径（仅控制台）**：`pricing.billingRule`（Billing 页与 GPU 选卡）+ 法务条款 `src/pages/legal.tsx`（自部署进入可服务状态起按秒计费，含空闲保活，直至触发空闲缩容）。ADR-0041 已把按小时端点移出售卖目录——这条路径的售卖去留待后端拍板（向导 `billingChoice` 仍提供 metered），**landing 不得再以它为口径来源**。

已修的反例：hero 徽章曾写 "No idle fee / 空闲不花钱"，与 "idle inside the window billed" 直接冲突。**2026-10-03 起「缩容到零 ¥0」口号系整体退役**——它是 ADR-0036 按卡时时代的用户承诺，双轨下用户侧不存在「端点空闲归零」：Track A 根本没有端点，Track B 期内常驻保温。现行口号是「按 token 计费，不用不花钱」，依据是 Track A 无部署即无 GPU 计费、调用只按 token 扣费。**任何价格或计费类声称，先在上列来源找到依据再写。**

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
- **不许写"注册即送"**——赠额与首充绑定，文案必须让"先充值"先于"赠送"出现（`landing.hero.grantNote` 是参照）。
- 上限（¥50 / ¥20）与有效期（90 天）必须紧邻金额出现。
- 邀请文案必须说清账龄条件："首充到账满 7 天且无退款后双方各得"——少任何一半都是误导。
- 邀请主张在 landing 的归属段是 pricing 卡下的邀请奖励条（2026-10-07 起，`landing.referral.*`）；`pricing.giftNote` 内的半句降为条款回声，全页以这两处为限（§1 规则 3）。
- ADR-0042 保留了这条渠道的关停讨论：若退款/邀请侧再出问题，landing 里的赠送文案同步删，并清理 `src/lib/acquisition.ts` 的归因入口与 `?ref=` 捕获。

## 4. 结构与固定件

- `landing.trust.*`：可带走的是我们托管过的物件（LoRA 适配器 + 已 Pin 版本）；底座权重（MS 链接版）字节从不落我们这里，无「我们的副本」可下。此条是钦定差异化，置顶一句话，不要在其他段重复。
- 证明位（2026-10-04 用例形态）：判据「**买家只为结果买单**」——引述（无客户可引，编造即广告法红线）与真诚姿态（复算位 5185082 / 招募位，先后被否）都不构成购买理由；抽象能力分类也不算 use case（被否一版）。改为**具体 use-case 合集**：六条场景卡（电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 客户模型交付 / 内部换掉公共 API），每条 = mono 行业标签（ICP 身份匹配入口）+ serif 任务名 + 配方一句（谁/什么数据/训什么/接到哪）+ mono 脚注「拿到手 · 具体产物」。**能力声称必须对应产品既有流程**（导入底座/数据集上传/LoRA SFT/评测/部署/版本切换/适配器导出），新增用例先核对流程再写；属他段的差异化（权重可带走/报告即验收/按 token 计费）只作脚注回声，不展开（同一主张 ≤2 次规则）。客户带/引述/指标管道整体退场，回填操作见下一条**回填指南**。`src/i18n/locale.test.ts` 守 key 对称；账单词汇不得回退到 §2 已退役口径。
- **证明位回填指南**（第一条真实客户授权到位时照此操作；历史版式与素材形态都在 git 里，不用考古）：
  ① **版式来源**——`ba4fede` = 模拟授权完整版（客户带瓦片 + 运营指标大数 + 引述 ×3，作者与客户带交叉引用），照抄结构、只换素材；`5185082` = 空置管道版（`CUSTOMERS`/`PROOF_ITEMS` 非空才渲染对应子块），适合只回填引述、不动版面；
  ② **素材形态**——客户带 `{ name, vertical }`（行业子标签必需，垂类买家靠它做身份匹配，比品牌名重要）；引述 `{ quoteKey, authorKey, roleKey, metricKey }` 中英各一份，作者与客户带名字交叉引用、一句以内、不带页面他处已出现的数字；运营大数（团队数/日均 tokens/可用性）必须先有**真实计数来源**（公开统计端点或运营事实），口径写进 §1 主张分配表——没有来源就继续不渲染；
  ③ **红线**——未授权署名/引述一律不得上线（广告法）；交付商类保持匿名（客户关系是商业机密）；`ba4fede` 里的指标值（48 团队/1.4B/99.97%）是模拟占位，绝不能随版式一起照抄；
  ④ **别走回头路**——真诚姿态（「别信文案自己复算」的复算位、「前 10 家条件好谈」的招募位）已被判据否掉：买家只为结果买单，回填后的证明位仍然只放「谁 + 用出了什么结果」；
  ⑤ 回填后跑 `pnpm verify` 与 `pnpm check:docs`（locale key 对称 + 文档戳新鲜度）。
- `CURL_SNIPPET`：hero 复制按钮与 CTA 段共用的单一来源。host 取线上单 host，`model` 是**部署名**而非模型 id。
- **网页 head 是副标题的第二份拷贝**：`index.html` / `en/index.html` 的 `meta description` 与 `og:description` 逐字等于对应语言的 `landing.hero.subtitle`——改副标题必须同步这两处，否则搜索摘要与分享卡仍带旧口径；OG 卡 `public/brand/og-card{,-en}.html`（→ `public/og-card{,-en}.png`）只镜像 hero title1/title2 + curl 命令，副标题不在其中（只有改标题/curl 才需重出卡）。
- `landing.hero.metrics.deploy10x`：仍是裸 claim，等实测中位数替换；证明段同理。

## 5. 验证

    pnpm typecheck && npx vitest run    # src/i18n/locale.test.ts 守 en/zh key 对称与非空值
    pnpm check:tokens
    VITE_MOCK=true npx vite --port 5199  # 再用 agent-browser 走：390px 公告栏=pinned 公告（mock seed 同为 ¥50 口径；空板时回退本表兜底文案）、
                                         # hero 徽章单行不截断、FAQ a2 三段、复制出的 curl 可跑

未决：证明段素材、`landing.hero.metrics.deploy10x` 的实测数字、线上 API host 复核、价目表 12 个待定单元格回填（等 `/catalog` 公布分价）、向导 metered 选项与法务计费条款的 ADR-0041 对齐（待后端拍板）。
