---
doc-type: reference-index
status: living — the editing rules for landing copy + the source of every published claim（文中点名的已退役静态价表镜像路径检查报「not found」属预期 —— 2026-10-21 公开面切流时删除）
paths-scope: frontend
last-verified: 2026-10-21
verified-against: 9c98503977ed45349bac4e11a13d1ddfd4597e5f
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
9. **落地页写给买方，不写给运维**（2026-10-14）：每一句都要能被没打开过终端的人读懂。判据是**解码步**——`专属端点期内常驻保温` 有一层解码，`闲置后第一次调用要多等几秒` 没有。运营者已经在控制台里，`/docs` 与 `/calculator` 里每个名词都在；落地页是买方读的那一份。
   - **术语在证据处存活，在推销处删掉**。分界线：术语是**物件**（可运行的命令、可核的数字、mock 的控制台字段）就保留；术语是**推销措辞**（专属端点 / 包时全含 / 控制面与数据面 / 预付余额 / 冷启动 / 底座模型 / Pin）就换成白话。
   - **不做双语两行**。不做「白话 + 技术口径：」的第二行——那是最容易两头下注的写法，两边都不读。
   - **例外两处，不得动**（2026-10-18：原三处，落地页那处 curl 命令卡同日删除，理由见 §1 块 02 行）：**两句上限** `mechanism.scaleLimits.*`（13 个家族 + other / 微调底座 ≤14B，怀疑者的入场券）；`perUse.spec` 的字段名（那是控制台预估卡的 mock，改白话就是撒谎）。⚠ **180B 已从上页退役**（账本判未实证）——只有 ≤14B 与家族数两句，不许补回第三句。
   - **保留的英文产品名**：`curl`、`base_url`、`jsonl`、`LoRA`、`QLoRA`、`MMLU`、`vLLM`、`base_url` —— 中文工程师本来就读这些。
   - 这条规则不适用于控制台与法务页：那是运维面，术语是该留的。
10. **能两字就不写三字**（2026-10-14，「less is more」原则）：判据是**去掉一个字就少一层信息吗**——不留就删。
    - **删副标题，不是删信息**：`faq.subtitle` 原本把七条问题的名单重抄一遍（39 字，答案就在下一行）；`proof.subtitle` 把六张卡的标题重抄一遍（57 字，卡就在 200px 下面）。**标题已经说过的，副标题不复述**。
    - **数字是最贵的东西**。同一个「¥2,434」一度出现在用例卡、价格表、FAQ a6 三处，`¥112` 四处——每多一处，读者每多一分「这是在推销」的判断，且越过 §1 规则 3。**价格只归首屏与价格表两处**，其余位置只给入口链接。
    - **删的是修饰，不是限定词**。「境内/境内」式的同义反复、并排的两个同义词、一句话里的第二个「就是」——先删这些。`LoRA`、`≤14B`、`±15%`、`base_url` 这类**限定**一个字都不能少。
    - **长度不是目标，重复才是**。块 01 的条款三段是页面上最长的一段，但它一次承担三件互不重叠的事（归属与隔离 / 零留存 / 留存的到底是什么）——保留三段，删的是每段的形容词。
    - 本条只管**推销文案**。`uc*In/uc*Out` 是引用的产物原样（客户原话 → 模型原话），照原样留着。

### 当前主张分配（改结构时同步更新）

| 块 | 唯一主张 | 实证 |
|---|---|---|
| hero | 贴一个链接就能开始，训练/部署/调用我们跑完 | 首屏**唯一可点动作** = 主 CTA（`usePrimaryCta`：匿名 `/register`，已登录深链 `/deployments?new=1` —— `Register.tsx` 无「已登录弹回」分支，不分叉就是一条死路；`?new=1` 是「新建部署」的一次性动词，`Deployments.tsx` 读完即从 URL 抹掉）；右栏 `IsoRack` 是纯装饰（`aria-hidden`、无交互、lg+ 才出现）；起价行 `hero.priceFrom`（**由发布费率卡派生**，不是文案常量：包天 ¥112.32 起 / 包月 ¥2,433.61 起，取自 `publicStartingPrices()`——整张费率卡的最小值，因为价类与负载不单调；与块 04 表格同源，真源 `src/lib/publicRateCard.generated.ts`）。`hero.topBadge` / `watchDemo` / `projectInquiry` 三键 2026-10-18 删除：前者是已删 `features` 段主张的残留，后两者让 390 下主 CTA 掉到首屏之外（实测 `top = −259px`）。观看演示降级到页脚资源列，微信入口归收尾块 |
| 01 `sovereignty` | 你投进来的东西随时能带走；底座权重的字节从不在我们这里 | 块内顺序判出来的，不可动：**先给能取回（正面）→ 再给从没存过（反面）→ 最后三段条款**。**⚠ 2026-10-18 二次改判**：三段条款由旧 `faq.a2` 逐字迁入的那条免责（托管流量过我们的网 / 私有化不出你的边界 / 完全不经过我们网络的形态尚未提供）换成**「除了你自己，没人拿它去训练别人的模型」→ 零留存 → 留存的只有计量与排障数字**。改判理由三条：旧句以「尚未提供」收尾，读者读到的是我们缺一形态；「prompt 与补全」是协议词不是买方词（规则 9）；首段那句「绝不用来训练公共模型 / 各组织互相隔离」两处都不成立——共享目录模型随 Track A 于 ADR-0046 退役，「公共模型」没有指称对象，而多租户隔离是**应有之物、不是卖点**，写进 pitch 位只是占一行。首段现在只留买方真会问的那一条：我的数据会不会被拿去训练别人。**首段的措辞不得再往前加码**：曾试过「除了你，没人知道，也没人能用」——「没人能用」正是现在这半句（复用即训练），「没人知道」不能写：运维与排障路径上存在人工访问，且「不留存」已经把它盖住了（第二段）。**零留存是有据的**：后端 `docs/architecture.md` §12 硬约束第 3 条「永不记 prompt/completion/数据集内容」，且访问日志只记 method/route/status/ids、无请求体（后端 `docs/product.md` §5 verified 列）——**它与主权背书是两码事，别拿主权守卫的通过当它的证据**。私有化那条流量边界**2026-10-18 随第五块 `paths` 整块退场**（`paths.comp1` 徽章 + `paths.b4` 都随之消失，理由见 §4 页面节序），本块因此也不必复述（规则 3）。**2026-10-18 删除原块尾「核法行」**（`sovereignty.verifyNote`，指控制台 `模型 → 版本` 那一行的「取回」）：落地页不写控制台操作指引，理由见 §4「落地页不承载控制台操作指引」。⚠ 不得出现「上传/拖入权重」类动词（规则 7 的对称错误），不得写「永久/一定」 |
| 02 `mechanism` | 贴一个链接就能跑起来；微调有没有用，跑一次就知道 | **一个动作 + 一个答案**：三步链（导入 → 检测选型 → 部署调用，`STEPS` 常量）+ 两句上限（`scaleLimits`，13 家族 + other / ≤14B，180B 已退役）+ 求值门（同一批题跑新旧两版）+ 用例目录（`UseCaseDirectory.tsx`，六条）+ **命令卡**（页面上唯一带 curl 的地方）。副标题接住「有数据没模型」那一类（04 硬要求），不复述 h1 的链接。规模上限只有两句，不许加第三句。**两句所在的卡与右邻求值门卡同形**（`tileIcon` + serif `h3` + muted 正文，2026-10-18 改判）：那张卡此前是块 02 唯一没有图标与标题的卡，正文还用了比邻卡更重的 `text-enterprise-text`，在一行两列里读成一块没有主张的规格贴纸。标题 `scaleLimits.title` 只承担「认得出 / 训得动」这层解码并把训练方法点名到 LoRA / QLoRA（ADR-0045：只收这两种，其余方法名全退），**标题不带数字**——`13 个家族 + other` 与 `≤14B` 仍只出现在那两句里，各一次。**⚠ 2026-10-18 命令卡整张删除**（连 `CURL_LINES`/`CURL_SNIPPET`/`CURL_ENDPOINT_LABEL` 与 `curlCard.*` 两键）：那张卡渲染的是 `POST /api/v1/chat/completions` + Bearer + JSON 体——2023 年后每家推理服务都长这样，它证明的是行业标配而不是本块的主张（规则 2 要求实证挂在本段的主张上，而它挂的是第三步「部署与调用」，那句已由 `stepDeploy.desc` 说过，规则 3 只许两次）；何况 `Bearer sk-...` 与 `"model":"my-deployment"` 都是占位符，匿名读者复制下来也跑不了，规则 2 的「怀疑者能自己验证」当场不成立。**块 02 的实证位改由用例目录承担**（六条各自对应控制台既有流程，且自带示例输入输出——那是匿名态下真读得到的东西）。命令的真源退到 `src/pages/Docs.tsx`（同一条 curl + Python + Node 三段，顶栏「开发者文档」可点，`landing-nav.test.tsx` 钉住出口恰好一处），**落地页不再出现任何 curl**。原网格里的核法行（`mechanism.verifyNote`）与命令卡同日删除后，块 02 不再有任何 `RevealGrid` 容器（进场动画随之退场，三步链自己的 `RevealGrid` 不动）。⚠ **有界 demo 面在公开面零字**：不放评估面、不写零承诺路径、也不加否认句（`src/pages/landing-demo-surface-copy.test.ts` 守） |
| 03 `compare` | 省下来的是运维，不是卡时 —— 只与自建比，公共 MaaS 列整列删 | 一条横带（`band.tsx` 的 `CompareBand`，`oursIndex` 由调用方给，不写死「第 3 格」），不是表格：390px 下表格 `min-w-[760px]` 装进 356px 可视宽、溢出的正是 Togence 那一列。**轴 = 运维与全含价，不是闲置**（2026-10-18 改判，理由见下「已修的反例」条：租户买预付包期、期内 `keepWarm` 常驻，闲置在两列都是同一笔机器钱，我们那格还更高）。**算账盒在本块**（07 §8 覆盖旧块表两格）：对照与它的钱同块，读者不跨屏合成；盒子与 `/calculator` 同形同源，两块读同一份包价数据，**下一个 session 看到「重复」不许删一处**。倍数句有条件（`ratio === null` 不渲染，也不代之以反向陈述）；作用域行随盒子走（不许被读成「比公共 API 便宜」） |
| 04 `pricing` | 模型规模 × 四种时长，先看到价格再决定 | **行 = 模型规模档、列 = 四种时长**的价目表（2026-10-21 公开面切流：行不再是「带宽档」——带宽是机器，见 §2 公开面）。表把四个时长并排放出来，而**时长由读者自选**——表是输出不是建议项。取值 `publicSizeRowPrices(sizeB)`（`src/lib/publicRateCard.ts`，读后端生成的 `src/lib/publicRateCard.generated.ts`）+ `formatCnyWhole`；**页面上不再有手写价格文案，也不存在第二张价表**——改价 = 后端改价 + 重新生成，`pnpm check:public-rate-card` 在漂移时红。**表头必须写明假设负载**（32K 上下文、8 并发，`landing.pricing.assumptionNote`）——否则读者会把「7B 那一行」当成「任何 7B 任何上下文」的价。规格**向上取整**到最近一档（`landing.pricing.tableNote`），所以公布的价不会比平台要准备的小。表头还要带「包天价就是闲置那天的价」（§2.5 第一条的连读防线）。按次两卡仍不给任何金额（见 §2 按次线）；卡内 CTA 与首屏同源 |
| 收尾 `closing`（**不编号**） | 无新主张 —— 三行复述 | **它不占图号、不进 `LANDING_SECTIONS`**（同 hero：承诺与签名都不是读者的第 N 个决定）。三行 = `closing.lines`（不写胶水代码 / 不猜卡多大 / 不自己盯账单），**全部是 01–04 已证过的主张的复述**（胶水代码 = 02 三步、JTBD 原词在 PRODUCT.md；卡多大 = 02 第二步；盯账单 = 03 `compare.self.ops`），复述位免举证（规则 2）。两个 CTA 并排：主 CTA 走 `usePrimaryCta` 同一根分叉，`联系我们` 走 `ContactModal` —— 与 Baseten / Fireworks / Together 的收尾同构，不是第三个买法。三行取**章节头那一档字号**（`text-3xl sm:text-5xl`）+ **bold**（比章节头的 semibold 更重）—— 它是全页最后被读到的东西，小一档（实测 24px vs 章节头 48px）读起来像脚注；「签名不是又一章」由家具缺席兑现，不靠字号。**左对齐不居中**：居中会把三行长短不一的整句变成楔形（左右两侧同时参差，读起来是诗），左对齐只让右缘参差、左缘是一堵齐平的墙，且最强的一句落在首行左端当锚；两个 CTA 跟着同一根左缘（居中按钮会浮在半空），与 hero h1 共用 `max-w-[720px] + px-4 sm:px-6` 因而在页面一头一尾同一条竖线上（全页只有这两处左对齐大字）。无 eyebrow 胶囊、无图号（`DESIGN.md` §6「an eyebrow on every section is AI grammar」）；zh 下用 `h2` 不拿衬线（子集 331 字，例外只放开 `.landing-shell h1`）。⚠ 本块禁止：任何「停着的卡不花钱」及同族说法（2026-10-03 退役口径）、「不猜」之外的动词承诺（「不用运维」「比自建省 X」） |

## 2. 声称必须与计费口径一致

**总口径是 ADR-0041（2026-09-29）定价，Track A 已由 ADR-0046（2026-10-10）退役**：card-hour 已降级为内部成本单位。**服务面只卖一样**——Track B 专属端点包天/周/月/季一价全包（期内常驻保温）。训练与评测不在这个断言里：它们是 ADR-0049/0050 的**按作业/按次**形态（见下「按次线」），ADR-0036 决策 1 的「无 per-job 产品」对推理仍然成立，训练与评测是它的豁免。共享目录模型按 token 的售卖线（含 `GET /catalog`、`catalog_tokens` 计量与 `catalog_token` 账单行）连同其页面/导航/文案一并删除，landing 不得再出现按 token 计费口径。改文案前逐条对照：

- **Track B（包时全包）**：档位价 = source 卡时成本 × 窗口 × 时长档乘数（day 1.8 / week 1.4 / month 1.3 / quarter 1.15，越久越低）。**console 的价目面走需求报价**（`POST /deployments/reserved/quote` —— 买家声明速度/上下文/并发，平台给出四档包价；ADR-0052 退役了 `GET /deployments/reserved/packages` 这条机读面路由），**公开落地页**读平台生成的发布费率卡（未登录调不到控制面，所以价随构建下发）；`src/lib/gpuBands.ts` 的卡时费率是 operator-only 台账，**不是**价基准。条款以 `landing.pricing.tierNote` 为准（期内常驻保温、到期前可续费）。**块 04 的价目表读的就是这张费率卡**（`publicSizeRowPrices(sizeB)` + `formatCnyWhole`）：行 = 模型规模档（`PUBLIC_SIZE_LADDER`），列 = 四档时长，**时长由读者自选，表是输出不是建议项**。⚠ 两条页面层规则：① **表头必须写明假设负载**（32K 上下文、8 并发）——读者会把「7B 那一行」当成「任何 7B 任何上下文」的价；② 表头附近必须写明「包天价就是闲置那天的价」——否则读者把它与块 03 那格并读时会推出「我们没有闲置成本」。⚠ 价格仍只归首屏起价行与这张表两处（规则 3）；块 03 的算账盒读同一份费率卡，不构成第三处。
- **公开面（2026-10-21 切流，ADR-0052 §公开面）**：公开落地页与 `/calculator` 以**声明负载**（模型规模 × 上下文 × 峰值并发）为单位，发布每档时长的一个全包价。**带宽档、卡数、卡型、供应商、卡时费率、时长乘数、窗口秒数一处都不公布**——带是机器（#43「机器全隐，含带」），公开面让读者挑档位等于把机器摆在读者面前。价卡由平台自己的价格函数生成（后端 `F:/InferenceAndTrain/scripts/public-rate-card.ts` → 前端 `src/lib/publicRateCard.generated.ts`），**手抄价表被禁止**：改价 = 后端改价 + 重新生成，`pnpm check:public-rate-card` 在漂移时红。**公开价是起价**（页面写「起」，控制台的报价才是承诺；公开面不承诺速度），**装不下的负载不给数**（回落到「按需报价」，不猜）。
- **按次线（训练与评测 · 2026-10-14 上价格页）**：卖第二种买法，不卖第二种价。后端 ADR-0049 定的是**形态**——`price = rate(model_tier) × dataset_tokens × epochs + floor`、提交即锁价、交付才结算——但 rate 与 floor 本身仍是待校准样本的独立决定；ADR-0050 的评测档位表（`GET /api/eval/tiers`）按设计今日为空，`POST /api/eval/quote` 无实测即 422 `eval.QUOTE_UNAVAILABLE`（「无档可买」是产品状态不是故障）。所以：**landing 不得出现任何训练/评测的金额或单价**，也不得写「只为交付付费」「锁定报价」「包时端点内训练免计量」——这三条后端已裁定、前端未接（`src/lib/resources/training.ts` 至今不调 `/api/training/quote`，控制台只有 `billing.estimate.*` 的「未计费」预估卡），写上去就是虚假声称。按次的可核实证只有两处：预估卡与评测费用行，都在控制台「用量与账单」页——三张卡下方那一行 `perUse.terms` 是这条口径的唯一条款位，卡内不再各自复述。
- **按卡时 metered 路径（仅控制台 · operator-only）**：`pricing.billingRule`（Billing 页与 GPU 选卡）+ 法务条款 `src/pages/legal.tsx`。ADR-0041 已把按小时端点移出售卖目录；**去留已定（gh #188 第 4 条，2026-10-10）：保持 operator-only 内部路径**——**2026-10-20 部署面切流：向导已无 metered 选项**——部署向导只剩包价一条买法（`billingChoice` 与选卡、月度报价两步一并退场），`GET /deployments/metered-eligibility` 只剩内部门控用途；法务条款已删客户向「按秒计费（含空闲保活）」改为专属端点包时一价。**landing 与法务不得再以 metered 为口径来源**。残余待决见 §5。

已修的反例：hero 徽章曾写 "No idle fee / 空闲不花钱"，与 "idle inside the window billed" 直接冲突。**2026-10-03 起「缩容到零 ¥0」口号系整体退役**——它是 ADR-0036 按卡时时代的用户承诺；Track B 期内常驻保温，用户侧不存在「端点空闲归零」。**⚠ 2026-10-18 追加**：同一条退役也适用于**块 03 的轴**。块 03 原本以「闲置的卡时」为对比轴、标题问「闲置的卡时和运维，谁扛」，但租户能买到的只有 `reserved`（`keepWarm`，期内不缩容），会缩容到零的 metered 路径是 operator-only——闲置在两列都是同一笔不可压缩的机器钱，且我们那格的包价（48G×1 包月 ¥5,148）高于自建月租点值（¥3,000）。拿它当轴等于宣告「这一行我们赢了」。轴改为**运维与全含价**，`landing.compare` 的键随之改名（`rowIdleOps` → `rowOpsAllIn`、`self.idle` → `self.ops`、`ours.idle` → `ours.ops`）。**「闲置那天也在价里」必须留在 ours 格里**（§2.5 第一条）——它现在的角色是全含价的组成部分，不是这一行的卖点。**按 token 计费的口号（「按 token 计费，不用不花钱」）随 Track A 于 ADR-0046 一并退役**——landing 价格段今日只承载两件事：专属端点包时一价，与按次的训练/评测**形态**（后者不给任何金额，见上「按次线」）。**任何价格或计费类声称，先在上列来源找到依据再写。**

**算账页（gh #189，2026-10-10 作落地页 06 节落地；2026-10-11 拆为独立公开页 `/calculator`，落地页只留 `#pricing` 卡内的示例账盒 + 入口，两处数字同源于 `monthlyComparison`；2026-10-18 输入面改为「形状 + 一个可改的自建月租」）**：页上的对照只有两列 ——「自建」与「我们」。**不出现任何第三方的产品名或单价表**（竞品只做功能与定位的定性对比）。自建侧六项全是读者可复算的行业口径（公开按需挂牌的月租点值、0.25 FTE、人日单价），不是我们的内部成本；内部卡时费率与 source 成本仍是 operator-only，绝不入前端，档位窗口秒数与乘数也不进 bundle（价 ÷ 窗口 ÷ 乘数可反推 source 成本）。**GPU 月租只报一个数并报来源**（取法 / 基准月 / FX / 样本构成）——**不得再派生区间**，那对 ×0.83 / ×1.39 的系数没有任何来源，而它比真实挂牌跨度窄得多、看起来更精确。结论句固定在「差额几乎全在运维人力上；卡时两边都在付」，**不得改写为「最便宜」或任何竞品比价**，且它**有条件**（自建现金 ≥ 同容量包月价才发，判据与代价见 `docs/landing-calculator.md` §2/§3）。**⚠ 2026-10-18 改判**：原句是「差额全在运维人力**与闲置卡时**上」，与算式不符——闲置那一行是 `derived: true`，它是 GPU 月租的**拆解**、从不进入现金合计，所以它不可能是差额的一个加项；而机器那一侧方向相反（我们的包价高于自建月租点值）。句子现在必须同时说清两件事：差额在人力，卡时两边都在付。细节（取数规则、六项基准、破线矩阵、复检节奏）：`docs/landing-calculator.md`。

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

- **可带走的是什么**：可带走的是我们托管过的物件（LoRA 适配器 + 已存入的版本；页面文案写「存入你自己的存储」，不写 `Pin`——控制台里的 `Pin` 按钮名不外泄到落地页，见 §1 规则 9）；底座权重（MS 链接版）字节从不落我们这里，无「我们的副本」可下。此条归属位是 FAQ q4/a4，全页以那一处为限。**它今日挂得上实证**：`/models/:id` 版本行的「取回」→ `RetrievalDialog` 列文件并逐个另存（`GET /api/artifacts/manifests/{modelId}/{versionId}/files`，gh #198）。**落地页无独立的 trust 段**：`landing.trust.*` 已整体删除（superseded 2026-10-14），hero 底部 NOTES 标尺格渲染的是 `landing.hero.authBadges` 数组（件数 = 数组长度，组件按数组 map，不按索引取 key），两者互不承载。
- **取回出口的措辞与实现约束**（改这条前先读）：落地文件名取 `originalPath`，靠的是 fetch→Blob→`a[download]`（`src/lib/presign-download.ts`）——后端 SaasKit 2.4.0 签不出 `response-content-disposition`，对象本体叫 `blobs/{sha256}`，所以直链形态等于让用户下载一串十六进制。可点条件是「该行有我们托管的字节」：未 Pin 的 hub 行走 Pin 分支，适配器版本天然有字节，故**不按 `stagedAt` 筛**（筛了正好把适配器漏掉）。CI 覆盖不到的一条腿：桶侧 CORS 必须放行 `GET` 并回 `Access-Control-Allow-Origin`（预签名允许导航 ≠ 允许 XHR 读体），上线前按 §5 用 `VITE_MOCK=false` 手验一次。
- 证明位（2026-10-04 用例形态）：判据「**买家只为结果买单**」——引述（无客户可引，编造即广告法红线）与真诚姿态（复算位 5185082 / 招募位，先后被否）都不构成购买理由；抽象能力分类也不算 use case（被否一版）。改为**具体 use-case 合集**：六条场景卡（电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 客户模型交付 / 内部换掉公共 API），每条 = mono 行业标签（ICP 身份匹配入口）+ serif 任务名 + 配方一句（谁/什么数据/训什么/接到哪）+ mono 脚注「拿到手 · 具体产物」。**能力声称必须对应产品既有流程**（导入底座/数据集上传/LoRA SFT/评测/部署/版本切换/适配器导出），新增用例先核对流程再写；属他段的差异化（权重可带走/报告即验收/专属端点包时）只作脚注回声，不展开（同一主张 ≤2 次规则）。客户带/引述/指标管道整体退场，回填操作见下一条**回填指南**。`src/i18n/locale.test.ts` 守 key 对称；账单词汇不得回退到 §2 已退役口径。
- **用例目录的标题不带条数**（2026-10-18）：`mechanism.useCase.title` 今天是「常见的用法，控制台里都走得通。」/「Common workflows, runnable in the console.」，**原句是「六个场景」/「Six scenarios」**。写死条数把一组示例读成一份产品目录——读者会当成「我们一共就支持这六类场景」，而目录只承载块 02 的证明位（买家只为结果买单，见上条），既非全集也不承诺条数；同块 `scaleLimits.title` 早已按同一判据去掉数字（`13 个家族` / `≤14B` 只留在那两句正文里）。**新增或删除用例时不要把条数写回标题**；需要「这是例子不是目录」的语气就用「常见的用法」这类不定量表述。
- **用例优先级（渠道序 C/C′ → B → A2，A1 不服务；权威口径在后端 `docs/product.md` §3/§5 与 ADR-0024 amendment 2026-10-12，gh #201）**：主航道那条卡（客户专属模型交付）打头。换位只改 `content.ts` 的 `USE_CASES` 数组序——数组序即目录序，卡号与图号水印早已收敛掉，两份 locale 的 key 编号与渲染序无关，**不需要重编号**（2026-10-12 记的「重排要同时改 key 编号」是当时版式的约束，今日已不成立）。
- **页面节序**：hero + 四个编号块 + 一块不编号的收尾，**一段一个决定**（2026-10-18 由九段重写，同日第五块 `paths` 退场，见 `docs/landing-rewrite-brief.md`）。图号（**01–04**）真源是 `src/pages/landing/content.ts` 的 `LANDING_SECTIONS` 数组——**数组序即节序，图号 = 下标 +1**，由 `sectionIndex(id)` 派发给 `Landing.tsx` 的 `railSections` 与四个 `<SectionHeader index>`（`src/pages/landing-section-index.test.ts` 钉住）。`id` 锚点不随节序变，导航与页脚链接因此不用动；各节标题键与 id 同名（`landing.<id>.title`）。当前序 = **主权 → 机制 → 对照 → 价格**（读者依次要答：带得走吗 → 贴个链接能跑吗 → 凭什么信 → 多少钱）。**hero 与收尾块都不进数组** —— 前者是承诺，后者是签名，都不是读者的第 N 个决定；给不是决定的东西编号，会让「决定序列就是那个数」那条论证（DESIGN.md §6 / PRODUCT.md Anti-references）开始说谎。
  - **为什么是这四块**：每块独占读者的一个决定。合并会坏两件事——主张被复述（规则 3）与该块自己的证据被挤没（规则 2）。「证据」今天指块内自带的那一件可见物（块 02 的用例目录〔命令卡 2026-10-18 删除，见该行〕、块 03 的算账盒、块 04 的价目表），**不是**指向控制台的路径说明——后者 2026-10-18 全数退场，见下条。旧的九段里 `features`（一条链跑完）没有实证位、`internal`（B 的三条理由）与 `pricing` 的锁价句重叠、`faq` 的内容按主张分配进了块 01 / 04，故一并退场。
  - **⚠ 2026-10-18 第五块 `paths` 退场**（原「自己开通 / 按项目开通」两条对等买法）：它承诺的四条里三条控制台里自助就有——`b1` 按项目归集 = `/projects` + `/deliveries` 两个 org-scoped 页，`b2` 评测报告 = `/evals` 报告可导出，`b3` 对公合同与预付 = `POST /orders` 由登录用户自己建单、运营确认；`comp3` 增值税普票同理（发票申请页带抬头与税号）。把自助已有的功能包装成「另一个买法」，读起来像「买了这个才有」，是 §1 规则 3 的最坏形态。第四条 `b4`（私有化）里唯一不可取证的是那半句「**含维护**」——维护附件是一份不在任何仓里的合同文档（后端 licence 格式文档自述 "a contract document, not a file in this repo"），而 runbook 的 LIMITS 摆着这份交付的真实现状（无升级工具、无回滚、无 HA、支持承诺只在附件里）。留在页面上就是一条无法对仓内任何东西取证的价格/履约类声称。**微信、对公发票、C/C′ 主航道信号三处均无损失**：前两者仍由顶栏/页脚的「联系我们」与 `pricing.invoice` 承担，C/C′ 由块 02 用例目录的头卡（`mechanism.uc5*`，`USE_CASES[0]`）承担。
  - **收尾块 `closing`**（`src/pages/landing/closing.tsx`）：三行「不写胶水代码 / 不猜卡多大 / 不自己盯账单」＋两个 CTA（主 CTA 走首屏同一根 `usePrimaryCta` 分叉，「联系我们」走 `ContactModal`，与顶栏页脚同目的地同动词）。**三行全是复述，证据都在上面四块里**（胶水代码 = 02 的导入→选型→部署，JTBD 原词见 PRODUCT.md「Product Purpose」；卡多大 = 02 第二步；盯账单 = 03 的 `compare.self.ops`），规则 2 在复述位免举证，规则 3 限制同一主张的次数——这三句各自对应一个不同的已证主张。⚠ 收尾块**不许**出现「停着的卡不花钱」及任何同族说法：那条口号系 2026-10-03 整体退役（§2），包期价里闲置那天照付。「盯账单」说的是盯着看花在哪，与闲置计费无关，两者别混。两个 CTA 并排是竞品通例（Baseten / Fireworks / Together 的收尾都是自助 + 找人各一），不是第三种买法。
  - **anchor 与文件**：四块一块一个文件（`sovereignty.tsx` / `mechanism.tsx` / `compare.tsx` / `pricing.tsx`），收尾块 `closing.tsx` 独立成文件；横带渲染器（今日只剩块 03 用）单独成 `band.tsx`。2026-10-18 之前六段同挤在一个文件里（该文件随重写删除）。
- **uc6「换掉公共 API」的卖法**：这条不得写成「比调公共 API 便宜」。每卡 token 吞吐从未实测（后端 `docs/product.md` §O5 第 3 条），API 账单比较在测出来之前不可公布；涨价叙事下这条卡的正当理由是**价格确定性**——包时价固定，供应商重新定价打不到你——是价格结构不是价格水平。确定性主张的归属位是 pricing·锁价条（`pricing.certaintyNote`），这张卡只作回声，全页以两处为限（§1 规则 3）。§2 的比价禁句继续生效。
- **主权措辞守卫**（`src/pages/sovereignty-claims.test.ts`，随 `pnpm verify` 跑）：守卫把两份 locale 摊平成键路径，扫「不出 / 不能出门」与英文的否定-leave 族，命中集合必须 ⊆ 名单之并：`BACKED`（已背书，可说）= **空**（`sovereignty.boundary` 2026-10-18 改零留存三段后不再命中两个词族；`paths.comp1` 随第五块整块退场而消失——理由见上条）；`DEBT`（措辞待裁决，改好一项就从名单删一项）= `mechanism.uc4Foot`、`mechanism.uc4Desc`、`mechanism.uc6Desc`（键路径随用例目录并入块 02）；`NOT_A_CLAIM`（同字不同义，如 `pricing.perUse.terms` 的「不出现单价」是定价句不是边界句）。另断言 `DEBT` 三项**仍然命中**——新增越权措辞会红，悄悄删掉旧措辞也会红。`BACKED` 曾经还有一条「名单没有空条目」的用例，随最后一项退场一并撤下（空数组上断言非空是自欺）。英文正则收 ASCII 与 U+2019 两种撇号：落地页正文用印刷撇号（`can’t`），只认 `'?` 会让这个闸在一个词上静默失效。后端同名守卫只扫后端仓文档，扫不到 `src/locales`，所以这一条必须在本仓立。
- **合规徽章行**：**2026-10-18 随第五块一并退场**（原 `landing.paths.comp1` 私有化许可 / `comp3` 对公发票两枚）。等保（MLPS 三级）本就不出现——未做认证，2026-10-10 决定删除占位徽章；任何合规主张进页面前先有资质文件。同样的纪律今天适用于整行：拿不到仓内证据的徽章不挂。
- **2026-10-11 回滚三项（左右截图对照后裁决）**：① hero 恢复原状——CTA 回到三动作（注册主按钮 + 「观看演示」+ 「接项目？微信咨询」文字链），「观看演示」重新打开 `DemoVideoModal`（页脚 Resources 入口同时在），彗星纹理层 `StreamAmbience` 与 `late.css` 的 `.stream-*` 一并恢复；副标题今日为「导入、评测、上线都在一处——权重始终是你的。」（2026-10-14 把 ≤14B/180B 上限从首屏移进 `faq.a3`）；② how 撤销回程闭环线与 `landing.how.loopNote`，步骤角标 01–04 恢复；③ pricing 撤销「卡带宽×时长」价目表与 `tierNote` 句读改写。**⚠ 2026-10-18 改判**：这张表回来了，形态从分段控件换成真值表——**2026-10-21 再改判：行从「卡带宽档」换成「模型规模档」**（带宽是机器，公开面一处不出现，见 §2 与 §1 主张分配表块 04）。当年撤掉它是因为控件一次只给一个数、读者得点四次才拼得出档位价；换表之后这个理由不成立。**仍保留**：等保徽章不出现、compare 单行（轴已换成运维与全含价，见上）、用例示例输入/输出与起价行、features 段副标题删除与瓦片/水印卡号删除（节号 × 卡号择一）。
- **`CURL_SNIPPET` 已从落地页删除**（2026-10-18，与命令卡同批，理由见 §1 块 02 行）：`src/pages/landing/shared.tsx` 里的 `CURL_LINES` / `CURL_SNIPPET` / `CURL_ENDPOINT_LABEL` 三个导出与 `mechanism.curlCard.*` 两键一并退场，**落地页上零 curl**。命令的真源自此只有 `src/pages/Docs.tsx` 的字面量（quickstart 一处 + 代码示例 curl/Python/Node 三处，同一份字符串在该文件内手抄两次）。host 取线上单 host，且**路径必须带 `/api` 前缀**（`https://togence.com/api/v1/chat/completions`——裸 `/v1/*` 命中控制台 SPA `file_server`，POST 返 405，复制出的命令不可运行）；`model` 是**部署名**而非模型 id。`public/brand/og-card{,-en}.html` 与两份 `index.html` 的 `og:image:alt` 逐字镜像此命令，改 host 必须同改这三处并重出 OG 卡（`public/og-card{,-en}.png`）——**它们镜像的是 OG 卡自己的终端条，不镜像落地页**（落地页已无该卡）。
- **网页 head 是副标题的第二份拷贝**：`index.html` / `en/index.html` 的 `meta description` 与 `og:description` 逐字等于对应语言的 `landing.hero.subtitle`——改副标题必须同步这两处，否则搜索摘要与分享卡仍带旧口径；这一条由 `src/i18n/locale.test.ts` 逐字比对钉住（四处 meta 任一漂移即红），不再靠人记。OG 卡 `public/brand/og-card{,-en}.html`（→ `public/og-card{,-en}.png`）只镜像 hero title1/title2 + curl 命令，副标题不在其中（只有改标题/curl 才需重出卡）。
- **zh 首屏大标题走衬线，其余标题不走**：`Noto Serif SC` 只有 331 字子集（完整字体 15MB/weight，装不起；2026-10-18 为 h1「模型你选，剩下的我们跑。」逐字核过，326 + 5 = 331 字形，其余未变）。块 01–04 的章节题、收尾块三行与用例目录用到的汉字远多于此，整段放开会让浏览器逐字回退成衬线×黑体混排（一节标题里一半宋体一半雅黑）。所以 `src/index.css` 的例外只覆盖 `:lang(zh) .landing-shell h1` —— hero 的字形逐个核过、全在子集内；h2/h3 与 `.font-serif` 继续走 sans 回落。改 `landing.hero.title1/title2` 即会红：`src/pages/landing-serif-coverage.test.tsx` 从 `public/fonts/noto-serif-sc-subset.woff2` 的 cmap 直接比字形（node 自带 brotli，无新依赖）。想让节标题也上衬线 = 先重出子集，不是先放开 CSS。分享卡（`public/brand/og-card.html` / `og-card-en.html`）不跟这个例外——两张卡的标题都留黑体自托管栈，PNG 与页面 hero 标题不同族是刻意分工（1200×630 预览里黑体起笔更稳），不是待修的漂移。
- **落地页不承载控制台操作指引**（2026-10-18，三处同批删除）：控制台操作写哪、点哪里这类句子归操作位，不归落地页。三行 `mono` 核法行同日退场，键随之删除——`sovereignty.verifyNote`（「控制台里 模型 → 版本 那一行的「取回」」）、`mechanism.verifyNote`（「算账器算同容量的账，开发者文档给检测章节与调用示例」）。判据四条：① **信息零流失**——两条指向的能力在控制台原地自带说明（`RetrievalDialog` 的 `modelDetail.versions.retrieve.desc` / `.expires` / `.file`，`ProjectDetail` 的 `projects.usage.exportStatement` / `projects.deliveries.export` 与 `projects.deliveries.packHint`），读者在动作发生的地方读到它，不在落地页预读一遍；② **不预写未实现的东西**——`mechanism.verifyNote` 声称「开发者文档给检测章节」，而 `/docs` 至今没有检测/选型章节（`docs.*` 命名空间只有 quickstart / examples / concepts / reference），这句是拿一个不存在的章节作背书；③ 指向 `/calculator` 与 `/docs` 的真出口已在页上（块 03 算账盒的 `PublicLink`、顶栏「开发者文档」），同一目标再写一行纯文本是第二个出口、且是不可点的那个；④ 它把面向买方的说服页降级成操作手册的一页。**不要以「换个说法」的形式加回来**——同族第四行首屏出口行 `hero.exitLine` 与用例卡 `mechanism.useCase.pathNote` 已于同日按同判据删除（见上条）。
- **要读者核的东西必须可点**（2026-10-18 改判，两度）：落地页上「读者可以自己去核」的出口只能是**链接**，不许是让人抄路径的纯文本。`/calculator` 的出口是块 03 算账盒里的 `PublicLink`（带 `CALC_ENTRY_STATE`，返回是真回退）；`/docs` 的出口是顶栏导航那一项（同样走 `PublicLink`，`/en` 下落 `/en/docs`）。两条曾以纯文本存在——首屏出口行 `hero.exitLine`（「想自己先算一遍：/calculator · 想自己接一遍：/docs」）与用例卡核法行 `mechanism.useCase.pathNote`——2026-10-18 同批删除，键随之删除。判据三条：纯文本路径在 `/en` 变体上不归一、在中键/新标签上不可用、且读者要自己从正文里抠出路径抠错；同一页上 `/calculator` 可点而 `/docs` 不可点是 affordance 断裂，不是「诚实」。守卫在 `src/pages/landing-nav.test.tsx`（`/docs` 出口恰好一处且随语言变）。块 02 的 `mechanism.verifyNote` 曾被裁为例外（「写的是各页给什么、不是路径，保留」）——该例外同日撤销，按上一条并入删除。
- hero 指标位（曾为 `landing.hero.metrics.deploy10x`「Repeat deploys in seconds」）已随 `efdca2d`（2026-10-01）删除，现无裸指标 claim；证明段见上「证明位 → 用例位」。
- **首屏起价行**（2026-10-14 立，2026-10-21 改为派生）：`landing.hero.priceFrom`，渲染在 CTA 与咨询链之下（`hero.tsx`）。存在的理由是买方三问——「多少钱」过去只在 06 段，65% 滚动之后才出现。**2026-10-21 起这一行不再是手写文案**：文案改成带插值的句式（zh：`最轻的负载：包天 ¥{{day}} 起 · 包月 ¥{{month}} 起`），数字由 `publicStartingPrices()` 从生成的费率卡里取（全体价类的最小值），**页面里没有一个价格字面量**——改价 = 后端改价 + 重新生成，首屏与块 04 表自动同源。首屏给的是**起价**（最轻负载那一档），不是承诺；承诺由控制台的报价给。买价格的是买方，不是运维，所以它必须在首屏。
- **用例轮替周期**（2026-10-14）：`UC_ROTATE_MS`（`UseCaseDirectory.tsx`）与 `.landing-uc-progress` 的 CSS 时长**必须同改**——进度线是计时器的可视化，两处不同步就出现「线满了但没换」或「换了但线没满」。当前 9s。取值判据是中文默读速度（5–7 字/秒）：详情卡最长的配方句 176 字，完全读完要 25–35s，9s 是「抓得住主张、读不完就点」的折中。

## 5. 验证

    pnpm verify                         # THE gate：check:tokens → check:public-rate-card → typecheck → lint → vitest → sync:openapi:check
    pnpm check:docs                     # 文档戳 + 相对链接（改了本文件就跑）

    # 逐条读得懂的断言与它们的守卫
    src/i18n/locale.test.ts             # en/zh key 对称与非空值 + 两份 index.html 的四处 meta 与 hero 副标题逐字一致
    src/pages/sovereignty-claims.test.ts # 主权措辞的背书/记账名单（见 §4）
    src/pages/landing-demo-surface-copy.test.ts  # 公开面零「评估面/free tier/trial」口径，含否认句
    src/pages/landing-serif-coverage.test.tsx    # zh hero 标题字形 ⊆ 衬线子集（见 §4）
    src/pages/landing-section-index.test.ts      # 四个图号从真源派生（见 §4 页面节序）
    src/pages/landing-nav.test.tsx               # /docs 出口恰好一处且随语言变；受保护控制台路由无可点元素；锚点集合正确
    src/pages/deploy-cta-target.test.tsx         # 三处主 CTA 落点同一且是真路由
    src/pages/calculator-surface.test.ts         # 算账钩子只派生不重落公式（落位 = 块 03）
    src/lib/publicRateCard.test.ts               # 费率卡读法：向上取整、价类不透明、无机器词汇（见 §2 公开面）

    # 手验（mock 即可，VITE_MOCK=true npx vite preview --port 5199）
    390px  首屏：h1 两行 + 主 CTA 同在第一屏（主 CTA 的 getBoundingClientRect().top < innerHeight）；
            首屏可点目标只有常驻 chrome + 公告栏 + 主 CTA（导航注册胶囊 lg 以下不渲染）；
            NOTES 徽章排整格不出现；**块 04 价目表不横滑**（scrollWidth ≤ clientWidth）
    1440px 右缘轨的 01–04 与四块标题逐块对得上；块 02 三步链横排带箭头；收尾块无图号、不在轨上
    通读   块 01 三段条款完整（第二段是零留存、第三段点名留存的只有计量与排障数字）；块 04 表头写明
            「包天价就是闲置那天的价」；块 03 算账盒的倍数句在破线格不出现
    公开面 落地页与 /calculator 全文**没有**带宽档、卡数、卡型、卡时费率、时长乘数、窗口秒数；
            块 04 行是模型规模、假设写明 32K/8；首屏起价与块 04 同源；装载不下的负载回落「按需报价」
            而不是给一个猜的数；两页**不发业务请求**（只有会话探测与匿名漏斗信标）
    /docs 命令卡复制出的 curl 真能跑（host + `/api` 前缀 + model = 部署名）——落地页已无此卡，真源只剩 `src/pages/Docs.tsx`
    /models/:id 已存字节的行「取回」→ 落地文件名 = originalPath

    # 上线前唯一手验腿（真后端）
    VITE_MOCK=false                      # 真桶取回一次。headless 浏览器会把 blob 下载判成 cancelled，
                                         # CI 与 mock 都盖不到这条 —— 403/CORS 先查桶侧 AllowedMethod: GET 与
                                         # Access-Control-Allow-Origin，再确认部署的 CSP_CONNECT_SRC 已列存储 origin（上传能跑即已列）

## gh #188 进展（2026-10-10）

① **证明段素材** — 版式已改为用例目录（`USE_CASES`，见 §1/§4），无客户引述可填；真实客户授权到位前不上引述（未授权署名是广告法红线），不阻塞上线。
② **`landing.hero.metrics.deploy10x`** — 指标已删除（`efdca2d` 2026-10-01），无遗留裸 claim。
③ **线上 API host** — `https://togence.com/api/v1/*` 实测可用（未带 key → 401 `api-keys.KEY_MISSING`；`GET /api/announcements` → 200）；curl 已从漏 `/api` 的旧路径（POST → 405 命中 SPA）修正为 `/api/v1`；**⚠ 2026-10-18 落地页那处命令卡删除后，这份修正只落在 `src/pages/Docs.tsx` 与两张 OG 卡的终端条上**（三处同源），落地页不再镜像它。
④ **向导 metered 与法务** — 决定保持 operator-only 内部路径（见 §2）；`src/pages/legal.tsx` 已删客户向「按秒计费（含空闲保活）」，改为专属端点包时一价。

**卡时单价全面收敛（2026-10-10 三度续办）**：内部卡时表不是客户面价格（ADR-0041 scoped ADR-0036 头部；后端 issue 11 亦把费率字段移出租户面响应）。前端已把**全部租户面卡时显示**按 `GET /deployments/metered-eligibility` 门控（fail-closed）——`pricing.billingRule`、Billing 档位单价表（`Billing.tsx`）、钱包文案；**2026-10-20 部署向导的选卡与月度报价两步（`GpuSelectCards` / `StepSizing` / `QuoteForm`）整段退场**，向导不再显示任何卡时；`src/lib/gpuBands.ts` 头注改为「internal cost ledger」。实测：租户面 Billing 已无 `/卡片小时`，operator 仍有（部署向导已无 GPU 选择器）。

**gh #192 已实现并把价格面接回来（2026-10-10 四度续办）**：后端新增 `GET /api/deployments/reserved/packages`（4 档 × 4 时长的 CNY 包价，与购买**同一条算式**，preview ≡ 实扣 `paidCents`；`gpuType` 按卡型收窄到所属档、`gpuCount` 按卡数定价；未定价 gpuType → 400；路由声明在 `/deployments/:deploymentId` 之前；openapi + `F:/InferenceAndTrain/docs/api-contract.md` 同步；`F:/InferenceAndTrain/test/reserved-endpoints.test.ts` 覆盖量表=实扣与不泄露 source cost）。**2026-10-21 追加：该路由与它发布的「带 × 时长」表一起退役**（ADR-0052 §账单面 —— 带是机器，#43「机器全隐，含带」，所以这张与声明无关的表没有"去带版"；租户的价格是按自己声明报出来的价 `POST /deployments/reserved/quote`）。**同批追加：公开落地页也切走了** —— 静态镜像 `src/lib/reservedPackages.ts` 退役，公开价改读平台生成的费率卡 `src/lib/publicRateCard.generated.ts`（声明负载 → 发布价，机器全隐，ADR-0052 §公开面；公开面进 map #40 的范围是因为它与租户面同一条价格口径）。

前端据表恢复租户面价格：
- `Billing` 价格面 = 档位 × 时长包价表（实测 24G：¥81.22 / ¥442.18 / ¥1,759.68 / ¥4,669.92，与落地页「¥81 起」口径一致），operator 仍看内部卡时台账；页脚口径改为 `pricing.packageRule`；**2026-10-21 随 ADR-0052 §账单面 整段退场**（Billing 不再发布任何包价，页脚口径改为 `pricing.packageRule` 说「价格以报价为准」）；
- 部署向导第 4 步显示所选 **卡型 × 卡数 × 时长** 包价（实测 24G 周/月/季 = ¥442.18 / ¥1,759.68 / ¥4,669.92；3 卡季付 ¥14,009.76 —— 均由后端算出，前端不复算）；
- 第 3 步 `QuoteForm` 保留 ADR-0036 月度估算（公开面：月度总额 + 计费 GPU 小时），只隐藏「按档位公开卡片小时单价计费」一行 —— 三度续办的 `return null` 属过度收敛，已改回；**2026-10-20 随部署面切流整段退场**（向导不再有第 3 步，也不再调该端点）；
- `/sizing/quote` **未改动**：ADR-0036 §65、`docs/product.md` §2、`F:/InferenceAndTrain/docs/api-contract.md` §8.1 都把它记为租户面成本透明面，且它返回的是月度总额与计费 GPU 小时（非单价），故与 #192 里「门控为 operator」的备选建议不同 —— 已在 issue 上说明。**2026-10-20 追加：控制台不再调用该端点**（部署面只走包价报价 `POST /deployments/reserved/quote`），端点本身仍留在后端合同里。

门：后端 `tsc` + `F:/InferenceAndTrain/test/reserved-endpoints.test.ts`（17/17）；前端 `pnpm typecheck` / `check:docs` / `lint` / `sync:openapi:check` / `npx vitest run`（50 文件 385 用例）全绿。
