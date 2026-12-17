---
doc-type: guide
status: living
owner: src/pages/landing/
last-verified: 2026-12-17
verified-against: 39c5a52dab9a8f069fba0044ba74531bfa911026
verified-worktree: true
watch-paths:
  - src/pages/Landing.tsx
  - src/pages/landing/**
  - src/pages/Calculator.tsx
  - src/lib/publicRateCard.ts
  - src/lib/publicRateCard.generated.ts
  - src/lib/tcoCalculator.ts
  - src/locales/en.json
  - src/locales/zh.json
  - index.html
  - en/index.html
trigger: editing landing or calculator copy, structure, pricing, metadata, or public claims
---

# Landing copy policy

落地页与 `/calculator` 是对客公开面。文案本体在 `src/locales/{en,zh}.json` 的 `landing.*` / `calculator.*`，结构与门控在 `src/pages/Landing.tsx`、`src/pages/landing/*`、`src/pages/Calculator.tsx`。改任何公开文案前先读本页与 [copy-standard.md](copy-standard.md)（本页管事实与承诺边界，[copy-standard.md](copy-standard.md) 管语气、长度与写法）。

历史修订、旧键名和事故记录统一留在 [landing-copy-history.md](archive/landing-copy-history.md)，当前文档只写今天仍然成立的规则。

## 1. 编辑规则

1. **一段一个主张**：标题、副标题、正文之间不复述。
2. **主张挂实证**：每个主张后必须有读者能自己核的东西——数字、控制台行为或可运行命令；无实证的 claim 不写。
3. **同一主张最多出现两次**：归属段 + 一个条款/对比位，其余删除。
4. **删重复，不删事实**：可读性靠拆句，不靠砍条件、边界和数字。
5. **口径句不可压缩**：计费、赠额、法务措辞按原文保留；压缩会改变承诺。
6. **单一目标**：主 CTA 只指向注册或联系；注册关闭时撤掉注册入口，换成联系入口。联系卡只保留微信、邮箱与复制动作，不再堆第二个 CTA。
7. **按物件分权动词**：底座权重写“导入 / 粘贴 ModelScope 链接”；“上传”只用于 LoRA 适配器和数据集。
8. **家族数只认 OpenAPI**：当前是 13 个具名家族 + `other`，不写旧数字。
9. **写给买方，不写给运维**：推销措辞换白话；术语只在它是可运行物件或可核字段时保留。
10. **能两字就不写三字**：删修饰，不删限定词；价格、边界、条件一个字都不能少。

## 2. 当前结构与主张归属

| 区块 | 唯一主张 | 当前实现约束 |
|---|---|---|
| `hero` | 开源模型微调、评测与部署由平台完成 | `landing.meta.title` / `landing.meta.description` 与页面 head 逐字镜像；居中电影级宣言构图，`landing.hero.eyebrow` 给出「中国领先的开源大模型生产基础设施」定位锚点，`landing.hero.subtitle` 与 `landing.hero.subtitleNote` 说明流程与交付边界；主 CTA 走 `usePrimaryCta` 并配企业私有化预约与演示入口；下方以渐隐滚动带展示国产主力与国际开源模型家族，底部贴边地平线条轮播 3 组可复现基准并锚向 `#mechanism-benchmarks`；顶部无实时公告且非邀请制时不渲染静态占位条 |
| `01 mechanism` | 贴一个链接能跑起来；支持 13 个家族，微调上限 16B | 上半部左栏为四步无框流程（`landing.mechanism.stepImport.desc`、`stepTrainEval.desc`、`stepSizing.desc`、`stepDeploy.desc`）与支持范围（`scaleLimits.*`），右栏承接 `ClosedLoopFigure`（展示版本演进与计量隔离）；下半部保留单一锐角具名场景可复现公开基准对照（`mechanism.benchmark.*`，须注明基于公开基座与公开评测集可复现）；不再叠加交付实录、用例目录或 curl 示例 |
| `02 sovereignty` | 你带来的随时能带走；底座权重留在 ModelScope | 只承诺可取证范围；顶部以三列结构呈现请求不落盘、资产归属与审计承诺（`landing.sovereignty.boundary`、`landing.sovereignty.retrieval`、`landing.sovereignty.noStore`），下方以双栏交付物单据台呈现四类可导出项目验收交付物（`sovereignty.artifacts.*`），左栏切换条目、右栏常驻结构化验收单据并支持切换原始载荷预览（`eval-report`、`adapter_model.safetensors`、`POST /v1/chat/completions`、`statement-audit.csv`），零截图，界面演示视频仍归演示弹窗 |
| `03 compare` | 只为确定的业务负载买单，告别底层拼装；只与自建比 | 轴是 `landing.compare.rowOpsAllIn`；无框双列对照 `landing.compare.self.ops` / `landing.compare.ours.ops` 及三行范式差异；下方提供三档常见业务规模预设（`presetSmall`、`presetMedium`、`presetLarge`）实时驱动三大核心指标（`landing.compare.calcHook.*`）并按需展开自建假设明细，导向独立算账页 `/calculator`；不写竞品单价，不写“闲置免费” |
| `04 pricing` | 先看价格，再决定 | 顶部提供「公有专享部署 / 企业私有化年度授权」双模式切换；公有专享模式下 `quickQuote` 与价目表合为单外框工作台并共享时长状态，下方以无框摘要呈现训练/评测按次规则与一行轻量私有化切换入口；切换至私有化模式时呈现年度授权权益与预约入口（`landing.pricing.delivery.*`）；`landing.pricing.assumptionNote` / `landing.pricing.tableNote` 保留口径与假设负载 |
| `05 faq` | 开通前必须回答的问题 | 单列手风琴（默认全折叠）列出 `landing.faq.items` 六项：模型、归属验收、价格、首次唤醒与并发、私有化交付环境、开通与海外联系（根据 `REGISTRATION_CLOSED` 切换开放注册或 `landing.faq.inviteOnlyAnswer`）；与静态 JSON-LD 逐字对应 |
| `closing` | 无新主张，只复述 | `landing.closing.lines` 三行复述 + 一个主 CTA + 联系卡；不编号、不进 `LANDING_SECTIONS`；不再扩大成“不用运维”或“比自建省 X” |

页面节序的真源是 `src/pages/landing/content.ts` 的 `LANDING_SECTIONS`：**机制 → 主权 → 对照 → 价格 → FAQ**。hero 与 closing 都是承诺/签名，不是读者的第 N 个决定，因此不编号。首屏以下区块通过 `DeferredSection` 接近视口再加载，首屏即保留锚点 ID，不改变节序与跳转。

## 3. 价格与公开面约束

- 公开价只读 `src/lib/publicRateCard.generated.ts`；改价 = 后端改价 + 重新生成，`pnpm check:public-rate-card` 守漂移。
- 公开价是**起价**，控制台报价才是承诺；装不下的负载显示“按需报价”，不猜数。
- 公开面不出现带宽档、卡数、卡型、供应商、卡时费率、时长乘数、窗口秒数、显存、每卡、GPU、卡时、租卡、选卡。
- 训练与评测在 landing **不出现金额或单价**；只陈述按作业/按次的形态，不写“锁定报价”“只为交付付费”等未接能力。
- 不写按 token 计费、缩容到零免费、竞品比价、未认证合规徽章。
- 公告与发票规则：顶部公告位静态兜底走 `landing.newUserGift` / `landing.coldStart`（展示支持的模型家族与交付形态，首充赠额与邀请奖励归控制台内部），不在落地页价格区堆砌促销；`landing.pricing.invoice` 承载对公合同、发票、私有化授权与人民币/海外联系说明。
- 价格只归价目表与按负载看价处；块 03 算账盒读同一份费率卡，不构成额外价格来源。

## 4. 不可从代码自动推导的约束

- 底座权重以 ModelScope 链接常驻，平台不保存权重副本；可带走的是 LoRA/QLoRA 适配器和租户自己上传的版本。
- `landing.hero.closedLoop.metric.*` 是**演示值**，不是线上指标；改这些数字前必须重新审查其“只留三个数”的叙事作用。
- `index.html` / `en/index.html` 的 title、description、OG 字段逐字镜像 `landing.meta.*`；canonical 与 JSON-LD 只陈述组织、产品和 FAQ 中已有事实；`src/i18n/locale.test.ts` 负责锁定。
- 微信二维码与联系邮箱不得使用占位域名或明显假二维码占位；未配置 `VITE_CONTACT_WECHAT_QR` 时仅展示微信号、邮箱与一键复制动作，不得展示无法扫描的占位二维码。
- 演示视频去掉登录与空档、静音自动播放、带字幕与真实控制台封面；不得重新加入未经脱敏的控制台画面。
- `VITE_RUM_ENDPOINT` 未配置时不发送任何数据；配置后通过 `navigator.sendBeacon` 上报 LCP、INP、CLS 与页面路径。
- zh hero 标题使用衬线字体子集；改标题必须通过 `landing-serif-coverage.test.tsx`，不能直接放开 CSS。
- 落地页不承载控制台操作指引；`/calculator` 与 `/docs` 的出口必须是可点链接，不能写让读者抄的纯文本路径。
- 真实桶下载的 CORS 与 CSP 连接源无法由 mock 或 CI 完整覆盖，上线前必须手验一次。

## 5. 验证

```bash
pnpm verify
pnpm check:docs
```

关键守卫：

- `src/i18n/locale.test.ts`：zh/en 键对称、meta/OG 与 `landing.meta.*` 逐字一致。
- `src/pages/sovereignty-claims.test.ts`：主权措辞只能在已背书集合内。
- `src/pages/landing-pitch-copy.test.ts`：公开面禁词与机器词。
- `src/pages/landing-vocabulary.test.ts`：同一概念只能有一个规范说法。
- `src/pages/landing-doc-keys.test.ts`：文档点名的键必须存在，退役键不得复活。
- `src/pages/landing-pricing.test.tsx`：价目行、默认档、价格数量与切换行为。
- `src/pages/landing-section-index.test.ts`、`landing-nav.test.tsx`、`deploy-cta-target.test.tsx`：结构、出口与 CTA。
- `src/pages/calculator-surface.test.ts`、`calculator-selfhost-cost.test.ts`：算账页只派生，不重落公式。
- `src/lib/publicRateCard.test.ts`：向上取整、价类不透明、无机器词汇。

手验：390px 首屏 CTA 与价目表不横滑；1440px 区块、轨道与两栏价目对齐；真实后端 `VITE_MOCK=false` 下完成一次文件取回。
