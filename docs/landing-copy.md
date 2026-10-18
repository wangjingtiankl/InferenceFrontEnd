---
doc-type: reference-index
status: living — the editing rules for landing copy + the source of every published claim
paths-scope: frontend
last-verified: 2026-10-18
verified-against: 428cece730f9d879b503f6f284c7a8f1d17d1c08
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
   - **例外三处，不得动**：`CURL_SNIPPET`（`src/pages/landing/shared.tsx`，真源是 `CURL_LINES` token 行，卡片渲染与复制按钮同源于此构造，标题承诺了 curl，动它就是毁承诺）；`faq.a3` 的精确上限（13 家族 / 180B / ≤14B，怀疑者的入场券）；`perUse.spec` 的字段名（那是控制台预估卡的 mock，改白话就是撒谎）。
   - **保留的英文产品名**：`curl`、`base_url`、`jsonl`、`LoRA`、`QLoRA`、`MMLU`、`vLLM`、`base_url` —— 中文工程师本来就读这些。
   - 这条规则不适用于控制台与法务页：那是运维面，术语是该留的。
10. **能两字就不写三字**（2026-10-14，「less is more」原则）：判据是**去掉一个字就少一层信息吗**——不留就删。
    - **删副标题，不是删信息**：`faq.subtitle` 原本把七条问题的名单重抄一遍（39 字，答案就在下一行）；`proof.subtitle` 把六张卡的标题重抄一遍（57 字，卡就在 200px 下面）。**标题已经说过的，副标题不复述**。
    - **数字是最贵的东西**。同一个「¥2,434」一度出现在用例卡、价格表、FAQ a6 三处，`¥112` 四处——每多一处，读者每多一分「这是在推销」的判断，且越过 §1 规则 3。**价格只归首屏与价格表两处**，其余位置只给入口链接。
    - **删的是修饰，不是限定词**。「境内/境内」式的同义反复、并排的两个同义词、一句话里的第二个「就是」——先删这些。`LoRA`、`≤14B`、`±15%`、`base_url` 这类**限定**一个字都不能少。
    - **长度不是目标，重复才是**。`faq.a2` 三段共 157 字是页面上最长的一段，但它是唯一一处把「托管流量过我们的网」写清楚的地方——保留三段，删的是每段的形容词。
    - 本条只管**推销文案**。`uc*In/uc*Out` 是引用的产物原样（客户原话 → 模型原话），照原样留着。

### 当前主张分配（改结构时同步更新）

| 段 | 唯一主张 | 实证 |
|---|---|---|
| hero | 粘贴 ModelScope 链接导入 → 得到 API（一行 curl） | 首屏右栏是**纯装饰**（`src/pages/landing/IsoRack.tsx`）：一排机柜加中间架高的 ToR 的等距线稿，iso-glow 语汇 —— 发丝线稿 + 唯一强调色（靛）只给活着的东西；图形本体是构建期生成物 `src/pages/landing/iso-rack.svg`（由 `iso-gpu/emit-hero.py` 从 iso-glow 候选表生成，勿手改），类名已改写到 landing 的 `iso-*` 词汇，颜色/辉光/动效全在 `src/styles/late.css` 的 hero 线稿段。活着的部分：风扇在转、盘位与端口指示灯在滚、ToR 小屏色块缓慢起伏、链路灯常亮/活动灯闪，两根数据线（一根粗护套自左侧进、一根细护套向右出）。`aria-hidden`、无交互、无文案、恒为运转中（有意偏离 iso-glow 原版的可点击交互：首屏不做成玩具），只在 lg+ 出现。不承载任何实证；curl 实证归 `#cta` 卡的 `CURL_LINES`/`CURL_SNIPPET`；首屏起价行 `hero.priceFrom`（24G 档包天 ¥112 起 / 包月 ¥2,434 起，与 `pricing.tierPrice` 同一口径，价格真源 `src/lib/reservedPackages.ts`）。项目咨询文字链 `hero.projectInquiry` **2026-10-16 由「接项目？钱按单算，报告即验收 →」缩为「接项目？按项目计费 →」**——原句是 delivery 段 eyebrow+subtitle+b2 的第四遍（§1 规则 3），且把 01 位还没兑现的「报价」写进首屏 |
| hero 徽章 | 兼容 OpenAI / Anthropic · 数据按组织隔离 · 模型与数据归属你（实际徽章就是 hero NOTES 那 3 项 = `landing.hero.authBadges` 数组全长） | `/v1/messages` 在 openapi 里；「粘贴 ModelScope 链接导入」另有 2 个存活位：`how.s1Desc`（流程步骤）与 `faq.a7`（条款位），全页以此为限。**2026-10-12 改写（gh #198）**：两位的「训练前先 Pin 到存储」措辞去掉——未钉存的 hub 底座现在也能训练（后端给了训练腿同源的 hub 拉取腿），改为「链接即可部署与训练」；Pin 仍是可选动作（字节入桶）。依据：后端 `docs/adr/0026` 的「Training Hub Leg」补记 + `docs/api-contract.md §8.6`；`training-lifecycle.BASE_VERSION_NOT_STAGED` 已从错误码表删除 |
| 公告栏（兜底文案） | 首充等额赠送（上限 ¥50）——公告板有置顶条目时此句不渲染（`GET /announcements` 动态内容优先，见 frontend-contract.md §17）。**2026-10-16**：原句尾的「支持对公发票」删掉——发票主张的落点只有 `delivery.comp3` 徽章与 `faq.a5`（§1 规则 3），公告栏是首屏最显眼的位置，不该占第三处 | §3 |
| features | 一条链跑完：识别 → 选卡 → 版本 → 接口 → 缓存 → 可覆盖 | 两大瓦片 = 标注 Simulated 的示意图（`landing.bento.demoNote`：卡型相对成本条 / v1→v2 差异，待补实测数字）；四小瓦片 = `strips.tsx` 切片证物；段副标题已删（不再逐条复读） |
| delivery | 交客户的不只是接口：报告即验收 + 按项目归集 + 对公发票 + 私有化部署（**07 位**：独立成段、位置后置，见 §4 节序；2026-10-16 删掉 `boundaryNote` —— 它与 `faq.a2` 近乎逐字重复，托管过我们的网 / 私有化不出你的边界 / 完全不过我们的形态尚未提供 三点全重，按 §1 规则 3 只留 FAQ 那一处，守卫 `BACKED` 同步删该键）。**标题 2026-10-16 重写**：原「从账单到验收 / 按项目接单，按项目计费。」三个短语没一个在说「你得到什么」——流程跨度（且顺序反了，验收在账单之前）、「接单」把我们放回承包商位置（与整页自助产品自相矛盾）、计费机制是最不重要的部分；真正的商品是 `b2`，却排在第三条 bullet。现为「交付给终端客户时 / **你要交的是单，不只是 API。**」——eyebrow 命名场景、标题命名差异，「单」一词双关订单与账单，正好盖住 b1/b2/b3。**标题不得复述「验收材料」**：该主张页面上已有 6 处提及（`proof.uc5In`/`uc5Out`/`compare.rowAccept`/`compare.cellAT`/`delivery.b2` + 条款位），再复述即破 §1 规则 3。 | **bullet 序 2026-10-16 改为 b2 打头**：C/C′ 渠道买的不是服务，是能直接交终端客户的验收件（后端 `product.md` §5 GTM）。旧序 b1/b3 领衔、b2 当第三条配角，把购买理由说反了——位置不是问题，主张选错才是。合同订单路径；`b1` 只讲**按项目归集**，且**必须带「不含存储」**（控制台 `projects.usage.subtitle` 与 `src/lib/resources/projects.ts` 都写明存储是组织级扣减、永不进项目账单——原句覆盖「部署」被账单当场推翻）。段内**唯一实证位 = `evidenceNote`**（控制台「甲方项目」页的账单汇总 + 对账单/交付单导出，§1 规则 2），它指出处不复述 bullet。**2026-10-16 改动**：段副标题删除（原文是 b1/b2/b3 的压缩复述）；eyebrow 由「从报价到验收」收窄为「从账单到验收」（段内不交付报价件，而 §2 禁止在 landing 挂训练/评测报价）；`b3` 不再复述发票（发票只落 `comp3` 徽章与 FAQ a5 两处，§1 规则 3），改为讲合同与预付的资金路径。`boundaryNote` 兼两职：托管与私有化的流量差异，以及「该形态尚未提供」这条缺口紧贴它所限定的那句承诺（FAQ a2 保留完整三段） |
| pricing | 花之前先看到价格（独占模型服务的时长档位） | ADR-0041（后端仓 docs/adr） |
| pricing·按次两卡 | 训练按作业、评测按次提交，先充值、用完即停——不用先包服务（`PerUseCard`，与包时卡同款卡面并排成三张；大字号位给计费单位「按作业/按次」而非金额） | 控制台可核：`billing.estimate.*` 预估卡 + `billing.evalCharges.*` 每次一行；卡内 `perUse.*.spec` 的每一行 `k/v` 都是页面上已有的字段名（预估卡的输入项、评测的打分器与账单列），三卡等高的空位由这块填——**不给任何金额**；形态依据 = 后端 ADR-0049（作业报价）/ ADR-0050（评测档位与结算），**只借形态不借数**，见 §2 按次条 |
| pricing·锁价条 | 包时档位下单即锁价，期内不随上游重新定价浮动（`pricing.certaintyNote`，三卡下方一行） | 涨价叙事下唯一可卖的价格轴是**确定性**而非水平（后端 `docs/product.md` §3）；§2 的比价禁句对这一行同样生效 |
| internal | **B 的三条购买理由，不是计费卫生**：① 上游涨价打不到你（包时价=对冲）② 微调到底有没有用（eval 求证）③ 你那 1 万到 10 万行语料（私有语料 + 不用于公共模型）（**05 位**，2026-10-16 新增）| 全部依据后端 `docs/product.md`：§3.B「Why B became painful in 2026」原文「**A duration-priced reserved endpoint is the hedge** —— the same fixed number, chosen for a year, is exactly what the API stopped being」，同节明令这是**价格结构**主张、**禁止当价格水平卖**（所以本段不说更便宜，标题是「你已经有个 API 在跑了。」——先承认现状再给理由）；§5「Eval is a product, not a feature」原文本段 dominant anxiety 是「did my fine-tune actually help?」；§3.B「Owns private domain data 1k–100k rows」。**第一版被否**（写成只给总额 / 余额上限 / 可复核三张计费卫生卡）：那是我方视角的计费说明，不是买方的转换理由——买方问题只有一个，「我已经在调一个 API 了，为什么要换成你？」⚠ **`pricing.certaintyNote`（下单即锁价）此前全页只出现 1 次**，埋在一屏价目的 footnote 里，B 的头号理由没有任何读者会当理由看到；本段把它提为正文第一卡。⚠ 写 `c1Desc` 时踩过坑：用「不**出现**单价」会命中主权守卫 zh 正则（同字不同义，别扩 `NOT_A_CLAIM`）；`c3Desc` 的「不用于公共模型」此前只在 `faq.a2` 出现过一次。三条 bullet 全部复用已可核事实，未新增任何未验证主张 |
| calc（gh #189） | 同容量下，自己拼链路的月成本约是专属端点档的 N 倍——成本只作佐证，主张仍是省心/全流程。**⚠️ 2026-10-18：该句是有条件的**——只在自建现金合计 ≥ 同容量包月价时出现，绑**读者当前填的**月租；破线格子（今天 80G×2/×4、96G×4）不出现也不代之以反向陈述 | 假设块 `src/lib/tcoCalculator.ts` + `docs/landing-calculator.md`。**算账钩子的两行实证**（`landing.pricing.calcHook.opsShare` / `.migration`，都在 `hookRow` 非空时渲染）：① `opsShare` = 自建现金里 `labor + driver + incident` 三条占 `cashTotalCny` 的百分比（「省麻烦」的可验证形式——那笔钱里有多少是人的时间；口径在 `pricing.tsx` 内取自 `selfHost.opsCny`（`src/lib/tcoCalculator.ts`），**不含卡租与冷启动卡时**，那两项是机器的钱）；② `migration` = `estimateMigration(HOOK_EXAMPLE.stack)` 的人日区间。两条都复用计算器的派生输出，落地页不重算公式。**⚠️ 2026-10-18 随 10/16/18/22 四票同批落地的三处**：① 钩子的框定句从「7–13B · 日均 2M tokens · 峰值 8 并发」退成**一个形状**（48G×1 包月，`calcHook.inputs` → `calcHook.example`）——框定句必须与数字一起换，否则等于把「我们替你算该买哪档」留在盒子里；② 倍数句随钩子走同一条件（上面那三格没有那句是**裁定**不是渲染缺陷）；③ 页面上那对无出处的派生系数（×0.83 / ×1.39）与月租区间文案已删，月租改成**可改输入 + 常驻来源行**（取法 / 基准月 2026-10 / FX 6.7220 / 来源等级——24G·48G 只有量级值，80G·96G 才是一手采样；守卫 `src/pages/calculator-rent.test.ts`）。三条退役的推导（参数量→带宽、并发→卡数、常驻小时→时长档含「量太小别包端点」的门）不再由公开面替读者做，容量判断移交注册后的向导。**人日主张全页两处**（`/calculator` 的「迁移工作量」拆解 + 此处合计区间，§1 规则 3 的 2/2）——**不得再往 `how`/`cta` 加人日**。**小时级时间主张仍不可发**：`readyAtMs`/`provisionSeconds`/`loadSeconds` 未取数 |
| pricing·邀请奖励条 | 邀请好友：首充到账满 7 天且无退款后，双方各得 ¥20 赠送额度（90 天有效） | ADR-0042；控制台「用量与账单」ReferralCard 同口径 |
| compare | 三个痛点没了——**标题的数字必须与 `COMPARE_ROWS` 的行数相等**（2026-10-14 由「四个」改为「三个」） | **2026-10-16 由 3×4 表格改为三条横带**（`CompareSection`）。诊断依据是实测不是感觉：390px 视口下表格 `min-w-[760px]` 装进 356px 可视宽、溢出 404px，**溢出的正是 Togence 那一列**——移动端只看得见「公共 MaaS」列，全部结论要横滑才拿得到。更根本的是**容器与任务错配**：本段的任务是「让用户点头」（认领），表格是核验装置，两者塞进一个容器都做不好。改法：① 场景升为每条带子的头部（原来只是 150px 窄列里一行小字，视线落不到）；② 三种买法竖排，去掉 `min-w-[760px]`、去掉 `.table-wrap`、**永不横滑**；③ 判决（✓/✕）从「读者知道问题之前就宣布结论」退回场景之后；④ `swipeHint` 与 `pricing.recommended` 两键删除（横滑提示是向读者要苦力活，推荐角标是判决前置的产物，Togence 行改用 indigo 底纹自己认领）。⑤ eyebrow 由「原来 vs 现在」改「三种买法，同一件事」——原句承诺**先后**，版面给的是**并列**。容器收 `max-w-4xl` 居中：横带每行只有一句，拉满 1440px 会在右侧留出空洞。**代价**：段落变高约 695px，失去「横扫一行做三选一」的动作。⚠ `交不出`/`拿不出` 里的「不出」会命中主权守卫 zh 正则，语义无关也硬命中——改用不含该字族的写法（「没有可交差的东西」），**不要**为绕开它去扩 `NOT_A_CLAIM`；同理缩短 en `cellDS` 会让守卫看不见仍在做的「不出域」主张，必须保留它认得的 `stays inside` |
| faq | 接入前必读（边界诚实） | a2 的三段；a3 是规模上限的唯一归属位（单节点服务 ≤180B、LoRA/QLoRA 底座 ≤14B——2026-10-14 从 hero 副标题移来，hero 首屏不再挂上限）；q4/a4 是「适配器与已存入的版本可带走」的唯一归属位（钦定差异化，勿搬动），实证见 §4 |
| cta | 开始用（结果型 CTA） | 可跑的 curl；副标题指按次入口（一次训练作业或一次评测，不必先包服务），包月主张已由 hero 起价行与 pricing 卡占位，此处不再复述 |
| 证明位 → 用例位 | 这些事做得到：六条**具体** use case，渲染序 = 客户模型交付 / 电商售后问答 / 保险核保初筛 / 政务指南问答 / 合同风险预筛 / 内部换掉公共 API（交付打头，与 §4 渠道序一致），每条 = 行业标签 + 任务名 + 配方一句 + 脚注「拿到手 · 产物」，全部对应控制台真实流程，不引述任何客户 | `USE_CASES`（见 `src/pages/landing/content.ts`，数组序即目录序；新增用例先核对既有流程）；每条另配「示例输入 → 示例输出」（`uc*In/uc*Out`，只演示行为口径、不带任何指标）+ 计算器入口（`landing.proof.priceFromLink`，链到公开页 `/calculator`）。**起价数字已从用例卡移除（2026-10-14）**——同一个「¥2,434」当时在用例卡、价格表、FAQ a6 三处重复，越过 §1 规则 3 的两处上限；卡片现在只留「算你的配置 →」，价格归首屏与价格表。**2026-10-16**：uc5 的 `uc5Desc`/`uc5Foot` 不再复述「报告即验收」——那条主张的落点收敛为 delivery `b2`（归属位）与 compare `cellAT`（条款位）两处，`uc*In/uc*Out` 因是引用的产物原样（§1 规则 10）保留原样 |

## 2. 声称必须与计费口径一致

**总口径是 ADR-0041（2026-09-29）定价，Track A 已由 ADR-0046（2026-10-10）退役**：card-hour 已降级为内部成本单位。**服务面只卖一样**——Track B 专属端点包天/周/月/季一价全包（期内常驻保温）。训练与评测不在这个断言里：它们是 ADR-0049/0050 的**按作业/按次**形态（见下「按次线」），ADR-0036 决策 1 的「无 per-job 产品」对推理仍然成立，训练与评测是它的豁免。共享目录模型按 token 的售卖线（含 `GET /catalog`、`catalog_tokens` 计量与 `catalog_token` 账单行）连同其页面/导航/文案一并删除，landing 不得再出现按 token 计费口径。改文案前逐条对照：

- **Track B（包时全包）**：档位价 = source 卡时成本 × 窗口 × 时长档乘数（day 1.8 / week 1.4 / month 1.3 / quarter 1.15，越久越低）。**console 的价目面一律读活端点 `GET /deployments/reserved/packages`**（`Billing.tsx` / `StepDeployConfig.tsx`），**公开落地页**读同一张表的静态镜像 `src/lib/reservedPackages.ts`（未登录调不到控制面）；`src/lib/gpuBands.ts` 的卡时费率是 operator-only 台账，**不是**档位价基准。条款以 `landing.pricing.tierNote` 为准（期内常驻保温、到期前可续费）。
- **按次线（训练与评测 · 2026-10-14 上价格页）**：卖第二种买法，不卖第二种价。后端 ADR-0049 定的是**形态**——`price = rate(model_tier) × dataset_tokens × epochs + floor`、提交即锁价、交付才结算——但 rate 与 floor 本身仍是待校准样本的独立决定；ADR-0050 的评测档位表（`GET /api/eval/tiers`）按设计今日为空，`POST /api/eval/quote` 无实测即 422 `eval.QUOTE_UNAVAILABLE`（「无档可买」是产品状态不是故障）。所以：**landing 不得出现任何训练/评测的金额或单价**，也不得写「只为交付付费」「锁定报价」「包时端点内训练免计量」——这三条后端已裁定、前端未接（`src/lib/resources/training.ts` 至今不调 `/api/training/quote`，控制台只有 `billing.estimate.*` 的「未计费」预估卡），写上去就是虚假声称。按次的可核实证只有两处：预估卡与评测费用行，都在控制台「用量与账单」页——三张卡下方那一行 `perUse.terms` 是这条口径的唯一条款位，卡内不再各自复述。
- **按卡时 metered 路径（仅控制台 · operator-only）**：`pricing.billingRule`（Billing 页与 GPU 选卡）+ 法务条款 `src/pages/legal.tsx`。ADR-0041 已把按小时端点移出售卖目录；**去留已定（gh #188 第 4 条，2026-10-10）：保持 operator-only 内部路径**——向导 `billingChoice` 的 metered 选项仍由 `GET /deployments/metered-eligibility` 门控、非 operator 隐藏；法务条款已删客户向「按秒计费（含空闲保活）」改为专属端点包时一价。**landing 与法务不得再以 metered 为口径来源**。残余待决见 §5。

已修的反例：hero 徽章曾写 "No idle fee / 空闲不花钱"，与 "idle inside the window billed" 直接冲突。**2026-10-03 起「缩容到零 ¥0」口号系整体退役**——它是 ADR-0036 按卡时时代的用户承诺；Track B 期内常驻保温，用户侧不存在「端点空闲归零」。**按 token 计费的口号（「按 token 计费，不用不花钱」）随 Track A 于 ADR-0046 一并退役**——landing 价格段今日只承载两件事：专属端点包时一价，与按次的训练/评测**形态**（后者不给任何金额，见上「按次线」）。**任何价格或计费类声称，先在上列来源找到依据再写。**

**算账页（gh #189，2026-10-10 作落地页 06 节落地；2026-10-11 拆为独立公开页 `/calculator`，落地页只留 `#pricing` 卡内的示例账盒 + 入口，两处数字同源于 `monthlyComparison`；2026-10-18 输入面改为「形状 + 一个可改的自建月租」）**：页上的对照只有两列 ——「自建」与「我们」。**不出现任何第三方的产品名或单价表**（竞品只做功能与定位的定性对比）。自建侧六项全是读者可复算的行业口径（公开按需挂牌的月租点值、0.25 FTE、人日单价），不是我们的内部成本；内部卡时费率与 source 成本仍是 operator-only，绝不入前端，档位窗口秒数与乘数也不进 bundle（价 ÷ 窗口 ÷ 乘数可反推 source 成本）。**GPU 月租只报一个数并报来源**（取法 / 基准月 / FX / 样本构成）——**不得再派生区间**，那对 ×0.83 / ×1.39 的系数没有任何来源，而它比真实挂牌跨度窄得多、看起来更精确。结论句固定在「差额在运维人力与闲置卡时」，**不得改写为「最便宜」或任何竞品比价**，且它**有条件**（自建现金 ≥ 同容量包月价才发，判据与代价见 `docs/landing-calculator.md` §2/§3）。细节（取数规则、六项基准、破线矩阵、复检节奏）：`docs/landing-calculator.md`。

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
- **用例优先级（渠道序 C/C′ → B → A2，A1 不服务；权威口径在后端 `docs/product.md` §3/§5 与 ADR-0024 amendment 2026-10-12，gh #201）**：主航道那条卡（客户专属模型交付）打头。换位只改 `content.ts` 的 `USE_CASES` 数组序——数组序即目录序，卡号与图号水印早已收敛掉，两份 locale 的 key 编号与渲染序无关，**不需要重编号**（2026-10-12 记的「重排要同时改 key 编号」是当时版式的约束，今日已不成立）。
- **页面节序**：图号（**01–09**）真源是 `src/pages/landing/content.ts` 的 `LANDING_SECTIONS` 数组——**数组序即节序，图号 = 下标 +1**，由 `sectionIndex(id)` 派发给 `Landing.tsx` 的 `railSections` 与九个 `<SectionHeader index>`。改节序**只改这一处数组**（2026-10-17 收单源；此前是两处手写 01–09，靠注释要求「两处同改」，漏一处即右缘轨与章节头对不上且不报错，现由 `src/pages/landing-section-index.test.ts` 钉住）。`id` 锚点不随节序变，导航与页脚链接因此不用动；各节标题键与 id 同名（`landing.<id>.title`）。当前序 = **对比 → 怎么用 → 功能 → 证明 → 内部团队 → 价格 → 交付 → 问答 → CTA**（2026-10-16 由 8 节增至 9 节）。
  - **交付当日改了三轮才定案**（都记在这，因为下一个人会想再改一次）：① 原序把交付排在 01（gh #201，2026-10-14），代价是首屏 hero 卖自助产品、第二屏就接「按项目接单，按项目计费」，产品本体（导入 / 检测 / 部署 / 训练 / 评测）要到第 5 屏才出现——页面最贵的两个位置在卖不同的东西。② 撤到 pricing 段末做子块——**也不行**：项目制交付是另一种**付费形态**，自带二段式版面（要点卡 + 咨询卡）与微信入口，塞进 pricing 会让那一段同时装三件事，且交付标题挂在 `pricing.h2` 之下只能降级成 h3。③ 定案：**独立成段、后置**（现 07 位）（价格之后、FAQ 之前）——先自助价与倍数，再长单形态，再消化顾虑。
  - **代价**：算账钩子从第 3 屏后撤到第 5 屏，`calculator_click_pricing` 会降；这是主动赌「六条用例带输入输出」比对比表更能消解「真能跑通吗」。
  - **待裁决**：本序与 gh #201（依据后端 `docs/product.md` §5 GTM「C/C′ is the main channel」/ ADR-0024 amendment 2026-10-12）在**位置**上分叉。注意与 §1 主张分配表的立场不同：交付段不撤，只是**后置**并换标题——C/C′ 仍是主渠道，那条主张一条没删。
  - **ICP 审计（2026-10-16，插入 internal 05 位的起因）**：全页以身份口吻点名买家的元素共 12 处（导航「交付合作」/ 首屏 CTA「接项目？按项目计费」/ compare 第 3 条带与两格 / delivery 段 eyebrow·标题·咨询卡 / pricing「专属交付」徽章 / FAQ q5 / 尾 CTA），**全落在交付团队；自助侧 0 处**——全页没有一句「如果你是……」，其余 ICP 只以行业标签（电商·客服、保险·核保、政务·热线、法务·合同、内部·知识库）存在于用例列表。命名一个人、其余当例子的排法，等于告诉没被点名的人「你是通用流量」。⚠ **别误读成「交付内容过量」**：实测 1440px 下 delivery 占全页 12.6%，是三个大内容段里**最小**的（how 7.8% < delivery 12.6% < pricing 17.2%），自助流四段合计 48.4%。真实病灶是 **B（内部团队）有一段内容是错的**，不是份额小：compare 第 3 条「客户签字的那份材料」预设读者有个要交付的客户，B 没有；delivery 段整段是「交付给终端客户时」，B 整段跳过。**A2 不受影响**——按 §3.A2 定义（一人公司、花的是 COGS）A2 本就是交付形态的人，06/07 段他能接住。根因在后端那边：`product.md` §5 原文是「C/C′ is the main channel (it is a **channel shape**, not a customer)」——**渠道形态不是客户**，落地页把它当客户直接对话了。compare 第 3 条因此挂 `bandProject`（「项目制」/「Per project」）标签，在版面上承认「这条只对有客户的人成立」，两条通用带不挂标签。
  - **2026-10-14 旧序（已废）**：交付 → 对比 → 价格 → 证明 → 怎么用 → 功能 → FAQ → CTA（01–08），判据是买方三问「能不能干我的活 → 比现在强在哪 → 多少钱」。更早的一版是 gh #201 的操作者序：证明 → 交付 → 怎么用 → 功能 → 对比 → 价格。
- **撤掉两处常驻身份锁（2026-10-17）**：早期不知道哪个 ICP 需求最大（后端 §3.A2 的第一手证据只有 N=1，且那个 1 是 A2 一人公司，不是 C/C′——「C/C′ is the main channel」依据的是**可达性**：有批准过的预算、有现成客户关系、缺分发与能开票的交付，**不是需求规模**，两件事不能混）。但解法不是「把 landing 写宽」：页面 95% 早已按**处境**写（compare 三条带 / internal / delivery 都是读者自己的场景），而处境的好处是一个人可同时身处两个处境——一个 5 人 SaaS 既「已经有个 API 在跑」又「要给客户交单」，不需要选边。真正把页面锁成一个 ICP 的只有两处常驻 chrome：① **导航的「交付合作」**——导航说的是「这个产品是干什么的」，它点名了一个 ICP。撤下，换「用例」→ `#proof`；② **首屏第三条 CTA「接项目？按项目计费 →」**——首屏第三动作读起来像身份宣告。改成「直接找我们聊 →」，不预设任何身份。**交付路径一条没删**：`#delivery` 段、页脚 colProduct 里的「交付合作」入口、ContactModal 全部保留，只是从一级身份位降到页脚——撤身份锁 ≠ 撤内容。⚠ 导航因此从 5 入口变 4 入口，`nav.delivery` 键保留（页脚仍在用）。
- **uc6「换掉公共 API」的卖法**：这条不得写成「比调公共 API 便宜」。每卡 token 吞吐从未实测（后端 `docs/product.md` §O5 第 3 条），API 账单比较在测出来之前不可公布；涨价叙事下这条卡的正当理由是**价格确定性**——包时价固定，供应商重新定价打不到你——是价格结构不是价格水平。确定性主张的归属位是 pricing·锁价条（`pricing.certaintyNote`），这张卡只作回声，全页以两处为限（§1 规则 3）。§2 的比价禁句继续生效。
- **主权措辞守卫**（`src/pages/sovereignty-claims.test.ts`，随 `pnpm verify` 跑）：ADR-0039 今日可背书的是**物件**（权重/数据集/语料的存放与移交）与指名的私有化交付形态（form (b)），托管请求路径仍过平台网关。守卫把两份 locale 摊平成键路径，扫「不出 / 不能出门」与英文的否定-leave 族，命中集合必须 ⊆ 三张名单之并：`BACKED`（私有化语境，可说）= `delivery.comp1`、`compare.cellDS`、`faq.a2`（`delivery.boundaryNote` 2026-10-16 删除）；`DEBT`（措辞待裁决，改好一项就从名单删一项）= `proof.uc4Foot`、`proof.uc4Desc`、`proof.uc6Desc`；`NOT_A_CLAIM`（同字不同义，如 `pricing.perUse.terms` 的「不出现单价」是定价句不是边界句）。另断言 `BACKED`/`DEBT` 各自**仍然命中**——新增越权措辞会红，悄悄删掉旧措辞也会红。后端同名守卫只扫后端仓文档，扫不到 `src/locales`，所以这一条必须在本仓立。
- **证明位回填指南**（第一条真实客户授权到位时照此操作；历史版式与素材形态都在 git 里，不用考古）：
  ① **版式来源**——`ba4fede` = 模拟授权完整版（客户带瓦片 + 运营指标大数 + 引述 ×3，作者与客户带交叉引用），照抄结构、只换素材；`5185082` = 空置管道版（`CUSTOMERS`/`PROOF_ITEMS` 非空才渲染对应子块），适合只回填引述、不动版面；
  ② **素材形态**——客户带 `{ name, vertical }`（行业子标签必需，垂类买家靠它做身份匹配，比品牌名重要）；引述 `{ quoteKey, authorKey, roleKey, metricKey }` 中英各一份，作者与客户带名字交叉引用、一句以内、不带页面他处已出现的数字；运营大数（团队数/日均 tokens/可用性）必须先有**真实计数来源**（公开统计端点或运营事实），口径写进 §1 主张分配表——没有来源就继续不渲染；
  ③ **红线**——未授权署名/引述一律不得上线（广告法）；交付商类保持匿名（客户关系是商业机密）；`ba4fede` 里的指标值（48 团队/1.4B/99.97%）是模拟占位，绝不能随版式一起照抄；
  ④ **别走回头路**——真诚姿态（「别信文案自己复算」的复算位、「前 10 家条件好谈」的招募位）已被判据否掉：买家只为结果买单，回填后的证明位仍然只放「谁 + 用出了什么结果」；
  ⑤ 回填后跑 `pnpm verify` 与 `pnpm check:docs`（locale key 对称 + 文档戳新鲜度）。
- **大瓦片素材（2026-10-10 决定）**：bento 两大瓦片保持**示意图 + `landing.bento.demoNote`「Simulated」标注**。曾评估用真实控制台截图替换（mock 下 8 张 1120×700@2x、中文/英文 × 亮/暗），因取景裁切与叙事匹配不达标被否——素材维持示意形态，`public/shots/` 不存在；如再启动，素材必须无半截文本/被裁边框，且与瓦片主张一一对应。
- **合规徽章行**：`landing.delivery.comp*` 只挂既有能力（私有化许可 / 对公发票）。**等保（MLPS 三级）不出现**——未做认证，2026-10-10 决定删除占位徽章；任何合规主张进页面前先有资质文件。
- **2026-10-11 回滚三项（左右截图对照后裁决）**：① hero 恢复原状——CTA 回到三动作（注册主按钮 + 「观看演示」+ 「接项目？微信咨询」文字链），「观看演示」重新打开 `DemoVideoModal`（页脚 Resources 入口同时在），彗星纹理层 `StreamAmbience` 与 `late.css` 的 `.stream-*` 一并恢复；副标题今日为「导入、评测、上线都在一处——权重始终是你的。」（2026-10-14 把 ≤14B/180B 上限从首屏移进 `faq.a3`）；② how 撤销回程闭环线与 `landing.how.loopNote`，步骤角标 01–04 恢复；③ pricing 撤销「卡带宽×时长」价目表（`landing.pricing.table*` 删除）与 `tierNote` 句读改写。**仍保留**：等保徽章不出现、compare 闲置+运维合并行、用例示例输入/输出与起价行、features 段副标题删除与瓦片/水印卡号删除（节号 × 卡号择一）。
- `CURL_SNIPPET`：hero 复制按钮与 CTA 段共用的单一来源。**真源是 `CURL_LINES`**（带语义色类的 token 行），`CURL_SNIPPET` 由它拼出、CTA 卡的高亮渲染也读它——所以「卡上看到的」与「复制到的」按构造即同一串字符，改命令只改 `CURL_LINES` 一处。host 取线上单 host，且**路径必须带 `/api` 前缀**（`https://togence.com/api/v1/chat/completions`——裸 `/v1/*` 命中控制台 SPA `file_server`，POST 返 405，复制出的命令不可运行）；`model` 是**部署名**而非模型 id。`public/brand/og-card{,-en}.html` 与两份 `index.html` 的 `og:image:alt` 逐字镜像此命令，改 host 必须五处同改并重出 OG 卡（`public/og-card{,-en}.png`）。
- **网页 head 是副标题的第二份拷贝**：`index.html` / `en/index.html` 的 `meta description` 与 `og:description` 逐字等于对应语言的 `landing.hero.subtitle`——改副标题必须同步这两处，否则搜索摘要与分享卡仍带旧口径；这一条由 `src/i18n/locale.test.ts` 逐字比对钉住（四处 meta 任一漂移即红），不再靠人记。OG 卡 `public/brand/og-card{,-en}.html`（→ `public/og-card{,-en}.png`）只镜像 hero title1/title2 + curl 命令，副标题不在其中（只有改标题/curl 才需重出卡）。
- **zh 首屏大标题走衬线，其余标题不走**：`Noto Serif SC` 只有 326 字子集（完整字体 15MB/weight，装不起）。落地页 zh 标题共 133 个汉字，其中 **47 个不在子集内**，整段放开会让浏览器逐字回退成衬线×黑体混排（一节标题里一半宋体一半雅黑）。所以 `src/index.css` 的例外只覆盖 `:lang(zh) .landing-shell h1` —— hero 的字形逐个核过、全在子集内；h2/h3 与 `.font-serif` 继续走 sans 回落。改 `landing.hero.title1/title2` 即会红：`src/pages/landing-serif-coverage.test.tsx` 从 `public/fonts/noto-serif-sc-subset.woff2` 的 cmap 直接比字形（node 自带 brotli，无新依赖）。想让节标题也上衬线 = 先重出子集，不是先放开 CSS。分享卡（`public/brand/og-card.html` / `og-card-en.html`）不跟这个例外——两张卡的标题都留黑体自托管栈，PNG 与页面 hero 标题不同族是刻意分工（1200×630 预览里黑体起笔更稳），不是待修的漂移。
- hero 指标位（曾为 `landing.hero.metrics.deploy10x`「Repeat deploys in seconds」）已随 `efdca2d`（2026-10-01）删除，现无裸指标 claim；证明段见上「证明位 → 用例位」。
- **首屏起价行**（2026-10-14）：`landing.hero.priceFrom`，渲染在 CTA 与咨询链之下（`hero.tsx`）。存在的理由是买方三问——「多少钱」过去只在 06 段，65% 滚动之后才出现。**值是文案不是组件**：24G 档包天 ¥112 起 / 包月 ¥2,434 起，与 `pricing.tierPrice` 同一口径，真源 `src/lib/reservedPackages.ts`；改价时**两处同改**（`reservedPackages.test.ts` 只钉真源与 tierPrice 的关系，不钉这一行）。买价格的是买方，不是运维，所以它必须在首屏。
- **用例轮替周期**（2026-10-14）：`UC_ROTATE_MS`（`UseCaseDirectory.tsx`）与 `.landing-uc-progress` 的 CSS 时长**必须同改**——进度线是计时器的可视化，两处不同步就出现「线满了但没换」或「换了但线没满」。当前 9s。取值判据是中文默读速度（5–7 字/秒）：详情卡最长的配方句 176 字，完全读完要 25–35s，9s 是「抓得住主张、读不完就点」的折中。

## 5. 验证

    pnpm typecheck && npx vitest run    # src/i18n/locale.test.ts 守 en/zh key 对称与非空值 + head 四处 meta 与 hero 副标题逐字一致
                                        # src/pages/sovereignty-claims.test.ts 守主权措辞名单（见 §4）
                                        # src/pages/landing-serif-coverage.test.tsx 守 zh hero 标题字形 ⊆ 衬线子集（见 §4）
    pnpm check:tokens
    VITE_MOCK=true npx vite --port 5199  # 再用 agent-browser 走：390px 公告栏=pinned 公告（mock seed 同为 ¥50 口径；空板时回退本表兜底文案）、
                                         # hero 徽章单行不截断、FAQ a2 三段、复制出的 curl 可跑、
                                         # rail 图号与节序一一对应、/models/:id 已 Pin 行「取回」→ 落地文件名 = originalPath
    VITE_MOCK=false                      # 上线前唯一手验腿：真桶取回一次。headless 浏览器会把 blob 下载判成 cancelled，
                                         # CI 与 mock 都盖不到这条 —— 403/CORS 先查桶侧 AllowedMethod: GET 与
                                         # Access-Control-Allow-Origin，再确认部署的 CSP_CONNECT_SRC 已列存储 origin（上传能跑即已列）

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
