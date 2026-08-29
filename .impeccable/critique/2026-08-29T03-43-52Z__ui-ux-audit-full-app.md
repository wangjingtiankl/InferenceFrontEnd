# UI/UX 诊断与优化建议 — InferenceFrontEnd

> 范围：`src/**`（17 个页面 + 4 个 UI 原语 + Layout + stores/lib），对照 `DESIGN.md` / `PRODUCT.md` / `tailwind.config.js` / `src/index.css`。
> 本文只做诊断与建议，未修改任何业务代码。
> 统计口径：`grep` 全量扫描（截至 2026-08-29）。

---

## 0. 先说结论

这是一套**已经被认真设计过、但没有被认真"实现"为系统**的界面。

`DESIGN.md` 写得相当成熟——Paper × Clay × Sage、衬线/无衬线/等宽三轴、纸张阴影、状态机文本化、明确的 Do/Don't。可代码里这些规范**没有一个落到 token 上**：

| 指标 | 实测 | 说明 |
|---|---|---|
| 硬编码 `oklch(...)` 字面量 | **约 750 处** | `--foreground/--border/--primary` 等 CSS 变量已定义，但页面几乎不消费 |
| Tailwind 默认色（`zinc/emerald/amber/red/blue`）混用 | **约 90 处** | 与 oklch 暖灰形成冷/暖两套灰阶 |
| 圆角种类 | **7 种**（4/6/8/9/12/16/24px） | DESIGN 规定只有 4 级 |
| H1 字号 | **3 种**（clamp / text-2xl / text-lg） | 路由切换时标题会跳 |
| `JSON.stringify` 直接渲染到 `<pre>` | **35 处 / 9 个文件** | 原始响应被当成 UI 一等公民 |
| 图标组件 | **0 个** | 用 ⧉ × ▴▾ 🙈👁️ ◐ 等 Unicode/emoji 代替 |
| 图表 | **0 个** | Billing/Observability 有用量数据但不画 |
| `transition` 使用 | **16 处，全部 `transition-colors`** | 无任何位移/透明度过渡 |
| `prefers-reduced-motion` | **0 处** | DESIGN 明确要求 |

**五个根因：**

1. **规范在文档里，不在代码里** → 每个页面凭手感复刻，漂移累积。
2. **两套色彩系统并存**（oklch 暖灰 + Tailwind zinc 冷灰）→ 视觉"不干净"的头号来源。
3. **圆角/阴影/间距/字号没有 token** → 7 种圆角、4 种错误样式、3 种 H1。
4. **后端响应结构不确定** → 各页面手写 4 层 `extractModels/pickArray/unwrapVersion` 兜底，并把 Raw JSON 做成 UI，牺牲了信息层级。
5. **零图标 / 零图表 / 零动效** → 只能靠文字与边框表达，所以"信息能看懂，但不好看"。

**同时必须保住的强项（不要重做）：**
- 状态机的文本化表达（`creating→provisioning→loading→ready` 状态条、`aria-current="step"`）非常扎实。
- Playground 的错误处理（冷启动倒计时、429 Retry-After 倒计时、Undo Clear、错误码 + 文本双行）是全项目最高水平。
- Layout 的 Build / Operate / Govern 三分法导航、Landing 的双语叙事、Login 的 Caps Lock 与 focus 细节。

---

## 1. 视觉层面

### 1.1 配色方案

**现状与问题**

- **(A) 令牌定义了但没被消费。** `index.css` 定义了 16 个 CSS 变量，`tailwind.config.js` 把它们映射成 `text-foreground / border-border / bg-muted / bg-primary` 等语义类——但页面里出现的是 750 处裸 `oklch(...)`：
  - `oklch(0.50_0.02_55)` × 248、`oklch(0.92_0.01_75)` × 129、`oklch(0.21_0.015_55)` × 107、`oklch(0.98_0.012_75)` × 98、`oklch(0.58_0.14_35)` × 66、`oklch(0.88_0.01_75)` × 48、`oklch(0.62_0.07_145)` × 19。
  - 后果：换主题/做暗色模式需要改 750 个地方；也无法用 lint 强制 DESIGN 规则。

- **(B) 边框太浅，"纸张感"变"糊成一片"。** `--border: oklch(0.92 0.01 75)` 与纯白底的亮度差仅约 0.08，在对比度偏低的外接屏/投影上卡片边界几乎不可见。而全站**只有这一个边框值**——分隔线、输入框、卡片外框、表格线全部同权重，层次全靠背景色差（白 vs 0.98）撑，而 0.98 与 1.0 的差异同样很弱。

- **(C) 冷灰与暖灰并置。** Tailwind 默认调色板与 oklch 令牌混用约 90 处：`text-zinc-500`（ApiKeys ×7、ModelDetail ×6、Datasets ×5、Training ×4）、`bg-zinc-900 + text-zinc-100`（JSON 预览块，Observability ×3、Quantization ×2、Playground ×2、Landing ×7）、`bg-red-50/text-red-700`（错误块，4 种写法）、`bg-emerald-50`、`border-amber-200`。zinc 是冷灰（hue≈240），oklch 令牌是暖灰（hue 55/75）——同一界面里两套灰并排，是"不精致"最容易被人察觉的来源。

- **(D) Badge 完全绕开了设计系统。** `components/ui/badge.tsx` 用的是 `bg-zinc-900 / bg-emerald-100 / bg-amber-100 / bg-red-100 / bg-blue-100` 等 Tailwind `-100/-800` 色阶，而 DESIGN 要求 sage 系语义映射。结果是状态色（emerald/amber/blue/red）与品牌色（clay/sage）不在一个色系里。

- **(E) 深色 JSON 块视觉过重。** `bg-zinc-900` 的 `<pre>` 在纯白纸张系统里是巨大的黑色块；Observability 一页 3 个、Landing 一页 2 个，页面重心整体下坠，与"冷静的档案仪器"调性冲突。

**改进方向**

1. **Token 化（最高优先级）。** 把 750 处字面量收敛为 ~12 个语义类：
   ```
   surface        oklch(1 0 0)
   surface-sunken oklch(0.985 0.006 75)   ← 内容区底（新增，见 3.1）
   surface-warm   oklch(0.98 0.012 75)
   ink            oklch(0.21 0.015 55)
   ink-soft       oklch(0.42 0.015 55)
   ink-muted      oklch(0.46 0.02 55)     ← 从 0.50 下调，见 2.8
   line           oklch(0.95 0.01 75)     ← 分隔线（新增）
   line-strong    oklch(0.92 0.01 75)     ← 输入/表格边框
   line-emphasis  oklch(0.88 0.01 75)     ← 虚线块/强调
   clay / clay-deep / clay-ink
   sage
   danger / danger-ink
   ```
   一次性 codemod 替换（`sed` + 人工过一遍 Playground/Landing 的复杂拼接）。**收益**：后续换肤/暗色模式只改一层；DESIGN 规则可被 lint/stylelint 强制；首次真正达成"一个系统"。

2. **边框分三级。** 分隔线 `0.95` < 输入/表格 `0.92` < 卡片外框 `0.90`。让"线"有层级是精致感最便宜的来源。卡片再加一层 `0 4px 16px oklch(0 0 0/0.03)` 兜底。

3. **禁 zinc/slate/gray。** 中性色只走 oklch 暖灰。JSON 预览块改为暖调深墨 `bg-[oklch(0.24_0.012_55)]` + `border-[oklch(0.32_0.012_55)]`，与纸张系统同温；同时给它 `max-h-[320px]` 与折叠默认态，避免大黑块霸屏。

4. **Badge 重做为语义色。** 底用 12% 透明度（`bg-sage/12` 形式或预生成的 oklch 浅色），文字用深一档的 ink 色：`success = sage 系`、`warning = clay 系`、`info = 中性蓝灰`、`danger = oklch(0.62 0.19 25)`、`secondary = paper-warm + ink-soft`。这样明暗主题可共用一套。

5. **错误文字统一 `danger-ink`。** 当前 `text-red-700 / text-red-800 / text-red-600` 三种并存。

---

### 1.2 字体排版

**现状与问题**

- **(A) 中文字重链断裂。** `index.html` 只加载了 `Noto+Serif+SC:wght@600;700` 与 `Source+Serif+4:opsz,wght@8..60,600;8..60,700`——**没有 400/500**。而 `index.css` 的 serif 栈里 `Noto Serif SC` 排在第二位，任何 `font-normal`/`font-medium` 的中文衬线都会被浏览器合成字重（发虚/发粗）。`body` 栈里的 `"Noto Sans SC"` 更是**完全没有加载**，中文正文实际落在 PingFang/雅黑上，与 Public Sans 的拉丁字形在 x-height 与字重上不匹配——中英混排时会出现明显的"两截感"。

- **(B) 任意值字体类绕过回退链。** Landing 用了 13 处 `font-['Source_Serif_4']`，而其他地方用 `font-serif`（47 处）。任意值类只声明了拉丁字体，中文会掉到系统默认 serif（Windows 上是宋体/SimSun），与 `font-serif`（→ Noto Serif SC）渲染结果完全不同。**同一个 Landing 页里两种中文衬线并存。**

- **(C) H1 三种尺度。** `clamp(1.75rem,4vw,2.25rem)`（Dashboard/Models/Deployments/Training/GpuCatalog/Billing/Quantization/Observability）、`text-2xl`（Playground/ModelDetail/ApiKeys/Datasets/DeploymentDetail/TrainingDetail）、`text-lg`（Login/Register）。切换路由时标题高度跳动。

- **(D) mono 行高被压扁。** `Models.tsx` 用 `leading-none` 渲染 helper 文本、`Datasets.tsx` 用 `leading-3`（12px 行高）渲染 12px mono 日期、`ModelDetail` 大量 `leading-4/leading-5`。12px 中文 + 16px 行高会挤成一团。DESIGN 明确要求 mono `line-height 1.5`。

- **(E) 中英之间无间距。** 标题写作 `总览 Dashboard`、`模型 Models`，直接空格拼接。中文与拉丁字母之间缺 0.1–0.2em 的间距，是中文界面"不精致"的典型来源（对比日文学术排版与多数国内优质产品的处理）。

- **(F) 时间与数字格式三套并存。** Models 用 `toLocaleString('en-CA', {dateStyle:'medium'})`、Deployments/Training 用 `toLocaleString()`（跟随浏览器 locale，不同用户看到不同格式）、ModelDetail 用自定义 2-digit。价格上 `¥${n}` 与 `¥${(n/3600).toFixed(6)}` 混用（GpuCatalog 的 `gpuPriceLabel`），同一列里小数位数从 0 到 6 位不等。

**改进方向**

1. **补全字体加载**（`index.html`）：`Source Serif 4` 400/600/700；`Noto Serif SC` 400/500/600/700；`Public Sans` 400/500/600/700；并显式加载 `Noto Sans SC` 400/500 或干脆从 body 栈中移除它（推荐后者——中文正文交给 PingFang/雅黑更稳、也更省流量）。
2. **禁用 `font-['Source_Serif_4']` 任意值类**，13 处全量替换为 `font-serif`；加 ESLint 规则或 grep 检查防止回潮。
3. **统一 H1**：抽 `.text-display`（`clamp(1.75rem,4vw,2.25rem)` / 700 / `-0.02em` / `text-balance`）到 `@layer components`，替换所有 `text-2xl` 的页面标题。
4. **建立 6 级 type scale 类**：`.text-display / .text-headline / .text-title / .text-body / .text-label / .text-mono`，页面只引用类名，不再手写 `text-xs font-mono tracking-wide opacity-60` 这类组合。
5. **中文排版细化**：`body { word-spacing: 0.05em }` 或在标题中英交界处插入 U+200A hair space；mono 行高统一 ≥1.5（`text-xs → leading-5`、`text-sm → leading-6`），删除所有 `leading-none/leading-3` 用于文本的场景。
6. **抽 `lib/format.ts`**：`formatDateTime`（统一 `YYYY-MM-DD HH:mm`）、`formatRelative`（"3 分钟前"）、`formatPrice`（`¥0.000123/秒`、`¥0.44/小时`，自动切档）、`formatCount`（`toLocaleString`）、`shortId`（前 8 位）。当前这些逻辑散落在 8 个文件、实现不一致。

**预期收益**：中英混排观感、跨页面一致性、数字扫视效率三项同时提升；`format.ts` 本身可砍掉约 120 行重复。

---

### 1.3 间距节奏

**现状与问题**

- **(A) 缺中间档。** 全站只用了 `gap-2/3/4/6/8`（8/12/16/24/32px），跨层级跳跃偏大。
- **(B) 标题与内容间距倒挂。** `CardHeader` 是 `p-6` + `space-y-1.5`（标题与描述间距 6px），`CardContent` 是 `p-6 pt-0`——**标题组与内容之间 0px**，比标题与副标题的 6px 还小。视觉上标题"黏"在内容上，这是卡片内部层次不清的直接原因。
- **(C) 层级倒挂。** 二级容器 `CardHeader p-6`（24px）> 一级列表行 `p-4`（16px）。
- **(D) 内容区与卡片同色。** `Layout` 的 `<main>` 是 `rounded-[24px] bg-white p-5 sm:p-6`，内部 Card 也是 `bg-white`，两者间距 24px 且只靠 0.92 边框分隔——两层白叠白。
- **(E) 移动端底部栏遮挡风险。** 底部固定 tab 高约 52px + safe-area，而 `main` 只留 `pb-16`（64px）；横向滚动的 tab bar 没有右侧渐隐，用户不知道右边还有内容。

**改进方向**

1. **定义三层间距语义**：`--space-card: 20px`、`--space-row: 14px 16px`、`--space-section: 32px`。页面根 `space-y-6 → md:space-y-8`（桌面更透气）。
2. **`CardContent` 补 `mt-4`**（或把 `CardHeader` 改成 `p-6 pb-4`），让"标题组↔内容"的间距大于"标题↔副标题"。
3. **内容区改极浅底**（见 3.1），从根上解决白叠白。
4. **底部栏**：`main` 的 `pb-16` 改为 `pb-[calc(4.5rem+env(safe-area-inset-bottom))]`；tab 容器加 `mask-image: linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 24px), transparent 100%)` 提示可滚动。

---

### 1.4 圆角与阴影

**现状与问题**

- **(A) 圆角 7 种，且与 DESIGN 冲突。** 实测分布：`rounded`（**4px**）在 ModelDetail ×23、Models ×8、Deployments ×7、Training ×6、Quantization ×6、Observability ×6……约 **60+ 处**，主要用于**列表行与内联块**；`rounded-xl`(12px) 约 60 处；`rounded-2xl`(16px) 仅约 15 处；另有 `rounded-full`、`rounded-md`(input, 6px)、`rounded-[9px]`(logo)、`rounded-[24px]`(内容区)。
  - DESIGN 规定：卡片 16px、控件 12px、输入 8px、badge pill。**在 16px 圆角卡片里放 4px 锐角列表行，是"廉价感"最直接的来源。**
- **(B) 阴影有 3 个手写值，但被大量覆盖。** `0 4px 16px 4%`、`0 8px 24px 4%`、clay glow `0 2px 8px 25%` 是准确的；但 `Card` 的默认阴影在多处被 `shadow-none` 覆盖（Models/Observability/Deployments/Training 的空态分支），而 Login/Register 用了 Tailwind 的 `shadow-lg`（冷黑 10%，又一个双系统）。`Landing` 还出现了一次 `shadow-sm`。
- **(C) 无任何 hover 微反馈的替代方案。** DESIGN 禁止 hover 上抬，但当前列表行的 hover 只有 `hover:bg-[oklch(0.98)]`——在 4px 锐角、1px 浅边框的行上，这个 2% 的背景变化几乎看不见。

**改进方向**

1. **圆角收敛为 4 级**：控件/输入 = 10px、列表行/内联块 = 12px、卡片 = 16px、大容器 = 24px、badge = full。**禁止裸 `rounded`（4px）**。
2. **在 `tailwind.config.js` 里覆盖默认值**：`borderRadius: { DEFAULT: '10px', sm:'8px', md:'10px', lg:'12px', xl:'12px', '2xl':'16px', '3xl':'24px' }`——这样即使有人手滑写了 `rounded`/`rounded-md`，出来的也是合规值。这是成本最低、最不容易回潮的做法。
3. **阴影收敛为 3 个 token**：`shadow-paper`（0 4px 16px 4%）、`shadow-paper-lg`（0 8px 24px 4%）、`shadow-clay`（0 2px 8px clay 25%），删除 `shadow-lg/shadow-sm/shadow` 等 Tailwind 默认。
4. **hover 反馈改为边框加深**：列表行 `hover:border-[oklch(0.88_0.01_75)]` + `transition-colors`，配合 12px 圆角，比背景色变化更克制也更容易被看见。

---

### 1.5 图标与图片

**现状与问题**

- **(A) 零图标组件，全靠 Unicode/emoji。** 复制用 `⧉`、关闭用 `×`、展开用 `▴▾`、显示密钥用 `🙈/👁️`、校验中用 `◐`、分隔用 `· / → / |`、返回用 `←`。
  - `🙈/👁️` 在 Windows 上渲染为**彩色 emoji**，与"档案仪器"的克制调性直接冲突，且跨 OS 字形不一致。
  - `×`（U+00D7）与 `←` 在不同字体下基线与字重不一，按钮里的垂直居中要靠 `translate-y-1/2` 硬凑。
- **(B) 侧栏 11 项导航纯文字，无图标。** 用户无法建立"位置记忆"，每次都要读文字；也失去了图标带来的视觉节奏。
- **(C) 零图片资产。** Landing 的"控制台预览"是 60 行手搓 DOM mock：三个 `oklch(0.92)` 灰点冒充窗口按钮、一条 68% 的进度条。细节不足以让人相信产品——而这恰恰是首屏最有说服力的位置。
- **(D) 无图表。** Billing/Observability 手握用量数据，却只渲染成一行 mono 文本 + Raw JSON。

**改进方向**

1. **引入 `lucide-react`**（按需引入，单个图标约 0.3KB，全站 20 个约 6KB gzip），或自建 16 个 1.5px stroke 的 SVG：`LayoutDashboard / FileStack / Rocket / Terminal / Database / GraduationCap / Gauge / KeyRound / Receipt / Activity / Copy / Check / X / ChevronDown / ChevronRight / Eye / EyeOff / Loader2`。
2. **统一 `IconButton`**：`h-8 w-8 rounded-[10px] hover:bg-paper-warm focus-visible:ring-2`，替换所有散落的 `× / ⧉ / 🙈 / 👁️`。
3. **侧栏导航加 16px 图标**（active 时 `currentColor`），并给每个分组一个视觉锚点。
4. **Landing 的 mock 升级**：填入真实产品色（clay 主按钮、sage 状态点、mono 数字、一张简化的 JSON 输出片段），并加 180ms 的 `opacity/translateY(8px)` 入场（尊重 reduced-motion）。
5. **补一张"血缘链路"SVG**（Upload → Detect → Validate → Deploy → Stream），比 Landing 现有的四段文案更能传达差异化。

**预期收益**：导航扫描时间显著下降；Landing 说服力提升；消除 emoji 带来的调性割裂。

---

## 2. 交互体验层面

### 2.1 动效过渡

**现状**：`transition` 全项目仅 **16 处**，且**全部是 `transition-colors`**；没有一处位移、尺寸、透明度过渡；`animate-*` 只有 `animate-pulse`（24 处）与 `animate-spin`（2 处，仅 Login/Register 的按钮）。

**问题**

- 路由切换是**硬闪**的：无过渡、无加载指示、无滚动位置恢复（长列表翻到下面点进详情再返回，会回到顶部）。
- 轮询状态更新是**瞬间替换**：deployment 从 `creating` 变 `ready`，只有 badge 颜色突变，用户会怀疑"是不是没刷新"。
- SSE 流式输出**无光标**：Playground 的 `<pre>` 直接堆字，缺少"正在生成"的实时感。
- 骨架屏 **4 套实现**：Layout 的版本卡片、Models 的 `h-[72px]` 块、ModelDetail 的 `h-4/h-3` 组合、Dashboard 的 `animate-pulse` Badge。
- `App.tsx` 的 `Protected` 只有一行英文 `"Loading session…"`，与其他页面的中英混排不一致。

**改进方向**（全部遵守 `prefers-reduced-motion`）

1. **过渡基线**：`duration-150 ease-out`；把 `transition-colors` 升级为 `transition-[color,background-color,border-color,box-shadow] duration-150 ease-out`。
2. **进入动画**：`animate-[fadeIn_180ms_ease-out]`（opacity 0→1 + translateY 4px），**仅首次挂载**，不要加在每次轮询的 DOM 上（会导致列表持续闪动）。
3. **状态变更 crossfade**：给状态 badge 加 `key={state}` + CSS transition，让"polling 生效了"被看见。
4. **路由进度条**：顶部 2px clay 进度条（`useNavigation` 或自研），成本极低、感知提升最大。
5. **统一骨架组件**：`<Skeleton className="h-4 w-32" />` + `<SkeletonList rows={3} />`，统一 `motion-reduce:animate-none` 与 `aria-busy`。
6. **Playground 流式光标**：`<pre>` 末尾 1px 宽闪烁光标（仅 loading），并补 **TTFB（首字节耗时）显示**——对 LLM 产品这是核心指标，当前完全缺失。
7. **滚动位置恢复**：详情页返回列表时恢复 scrollTop（`sessionStorage` 按路由键存）。

---

### 2.2 状态反馈

**先说优点**：这部分是全项目做得最好的——冷启动倒计时、429 Retry-After 倒计时、validating 的 elapsed 秒数、deployment polling 指示器、Undo Clear、Caps Lock 提示、复制成功反馈、`code: message` 双行错误、failed 终态的"创建替代"引导。**不要重做，只需统一与补全。**

**问题**

- **(A) `animate-pulse` 被当成通用 loading（24 处）**，但 pulse 语义是"不确定进度"。`ModelDetail` 一个文件 14 处。已知在进行中的场景（polling/validating/上传）更适合 spinner 或进度条。
- **(B) 无全局 toast。** 创建成功只在局部显示（Datasets 的 `ok` 文本、Deployments 的 `isSuccess` 条），切页即消失；没有统一的成功/失败反馈层。
- **(C) 错误/成功样式各 4 种变体**：`rounded bg-red-50` / `rounded-xl bg-red-50 p-3` / `rounded border border-red-200 bg-red-50 p-3` / `rounded-xl border border-red-200 bg-red-50`（success 同理）。
- **(D) 按钮 loading 只改文案**（`"Creating…"` / `"Deploying…"`），无 spinner；且 `disabled:opacity-50` 作用在 clay 底色上会变成**粉色**（clay 是低明度暖色，降透明度后偏粉），观感廉价。
- **(E) 破坏性操作无二次确认。** Training 列表行内直接放 `Cancel` 按钮——训练任务可能已跑数小时，误触成本极高；`Logout` 也无确认。
- **(F) 高危提示缺确认步骤。** ApiKeys 的"密钥只显示一次"只是一个静态 amber 块，没有"我确已保存"的确认动作。
- **(G) 文案语言混乱。** Dashboard 全英文（"No models yet — upload weights to begin"）、Models 中英混排（"暂无模型 · No models yet"）、Billing/Observability/GpuCatalog/ApiKeys 的 `Select org.` 是纯英文短句。

**改进方向**

1. **抽 4 个状态组件**：`<EmptyState>` / `<ErrorState>` / `<LoadingState>` / `<StatusBanner>`，统一圆角（xl）、内距（p-4）、20px 图标、文案结构（标题 + 说明 + 行动）。当前 12 个页面的这些分支可全部收敛，**预计删除 300+ 行重复**。
2. **引入轻量 toast**（`sonner` 约 3KB，或自建 context）：成功 3s 自动消失；错误常驻至关闭并带 `Retry` 行动按钮。
3. **危险操作二次确认**：`<ConfirmDialog>` 用于 Cancel / Logout / Revoke key；ApiKeys 增加"我已妥善保存"勾选后才允许关闭密钥块。
4. **`<Button loading>` 统一**：自动渲染 14px spinner，禁用态用 `bg-[oklch(0.58_0.14_35/0.45)]` 而非 `opacity-50`（避免粉色化）。
5. **文案规则**：UI 中文为主，技术标识符（字段名、state、HTTP path、错误码）保留英文原文；写进 `AGENTS.md`。补齐 Dashboard/Models/Observability 的中文描述，删除 `Select org.` 这类纯英文短句。

---

### 2.3 可读性与可达性（a11y）

**现状**：`aria-label` 约 50 处、`aria-live` 20 处、`role="status"/"alert"` 16 处、Login/Register/Playground 的细节（`aria-invalid`、`aria-describedby`、错误自动 focus、Caps Lock）做得不错。但覆盖不均。

**问题**

- **(A) 焦点环不统一。** `Button`/`Input` 有 `focus-visible:ring-2 ring-clay`，但：**侧栏 NavLink 完全没有 focus 样式**（依赖 UA 默认，在 `backdrop-blur` header 下几乎不可见）、退出按钮没有、Landing 的多个 `<Link>` 没有、ModelDetail 的 Deploy 链接有的有有的没有。`focus-visible` 只覆盖了 9 个文件。
- **(B) 列表行不可聚焦、不可整行点击。** Models/Deployments/Training/Datasets 的列表项是 `<div className="... p-4">`，只有右侧的 "View/Detail" 能 Tab 到；桌面端命中面积小。
- **(C) `<Label>` 被用于非标签场景。** `Observability.tsx` 的 `ObservabilityBlock` 与 `TrainingDetail` 用 `<Label className="font-serif text-sm font-bold">` 渲染**卡片标题**——`<label>` 未关联控件时语义错误，屏幕阅读器会误读。应当用 `<h3>` / `CardTitle`。
- **(D) `prefers-reduced-motion` 零处理。** DESIGN.md 明确要求，代码里 0 处；所有 `animate-pulse` 在减弱动效偏好下仍持续闪动。
- **(E) 对比度边缘/不达标。** `oklch(0.50 0.02 55)` 在纯白上约 4.6:1（勉强过 AA），但被大量用于 12px 小字；而 `oklch(0.85 0.01 75)`（Layout 的 `·` 分隔）、`text-zinc-300/400`（Datasets 的 `·`、ModelDetail 的 `—`）、`oklch(0.92 0.01 75)`（用作 `→` 和 `|` 分隔符）对比度均 **< 2:1**——虽是装饰性字符，但未加 `aria-hidden`。
- **(F) landmarks 不完整。** 无 skip-link；两个 `<nav>`（侧栏 + 移动端底部）都无 `aria-label`；`<aside>` 无 `aria-label`。
- **(G) 表格语义参差。** `ModelDetail` 有 `scope="col"` 与 `<caption className="sr-only">`，`DeploymentDetail` 有 `scope` 但 `TrainingDetail` 的 `th` 无 `scope`，`GpuCatalog` 表头完全无 `scope`。
- **(H) `<h1>` 数量**：Models/Deployments/Observability/Training 文件内有两个 `<h1>`（分属"未选组织"与正常分支，条件互斥，实际不违规），但应统一为每文件一个。

**改进方向（按性价比排序）**

1. **全站 focus 基线（一行改动覆盖 30+ 处不一致）**：在 `index.css` 的 `@layer base` 里统一
   ```css
   a, button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]) {
     &:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; border-radius: inherit; }
   }
   ```
   然后删掉散落的 `focus-visible:ring-*` 类。
2. **skip-link + landmarks**：`<a href="#main" class="sr-only focus:not-sr-only">跳到主内容</a>`；`<nav aria-label="主导航">`、`<nav aria-label="移动端导航">`、`<aside aria-label="侧栏">`。
3. **列表行可聚焦可点击**：整行包 `<Link>` 或 `role="row"` + `tabIndex={0}` + Enter/Space 处理，配 `hover:border-[oklch(0.88)]` 反馈。
4. **修 `<Label>` 误用**（Observability ×3、TrainingDetail ×1）→ `<h3>`；统一每文件一个 `<h1>`，卡片标题一律 `<h3>`。
5. **reduced-motion 兜底**：
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: .01ms !important; animation-iteration-count: 1 !important;
       transition-duration: .01ms !important; scroll-behavior: auto !important;
     }
   }
   ```
6. **对比度与装饰字符**：`ink-muted` 从 `oklch(0.50)` 下调到 `oklch(0.46)`（约 5.4:1）；所有装饰性 `· / → / | / —` 统一加 `aria-hidden="true"`。
7. **表格**：补 `scope="col"` 与 `<caption className="sr-only">`。

---

## 3. 信息与布局结构

### 3.1 层级清晰度

**问题**

- **(A) 三层同色——当前最影响"舒适感"的结构问题。** `body` 纯白 → `<main>` `bg-white rounded-[24px] p-6` → `<Card>` `bg-white rounded-2xl`。三层纯白叠在一起，仅靠 0.92 边框（对比度 1.2:1）分隔。结果是卡片"浮不起来"，整个页面看起来是一张大白纸上的一堆细线。
- **(B) 卡片被当成"接口调试面板"。** GpuCatalog 5 个 Card 里 4 个的主体是 `<details>Raw JSON</details>`；Observability 3 列主体全是 Raw JSON；Billing 3 个 usage 卡各带一个 Raw JSON。卡片在这里不是"信息容器"，而是"接口占位符"。
- **(C) 卡片无权重分级。** 所有 Card 同边框、同阴影、同 padding。Playground 的 `Controls`（操作区）与 `Output`（结果区，用户 90% 注意力所在）等重；Deployments 的 Sizing/Deploy/List 三张卡等重。
- **(D) Raw JSON 作为一等公民暴露。** 根因是后端 envelope 不确定——`Layout.tsx`、`Models.tsx`、`Deployments.tsx`、`Quantization.tsx`、`Training.tsx`、`Datasets.tsx` 各自实现了一遍 `extractModels / extractVersions / pickArray / unwrapVersion / safeSlice / safeDate`（有的 4 层嵌套兜底）。前端因为"不知道会返回什么"，所以把原始响应当成 UI 的一部分。**这既是 UX 问题，也是架构信号。**

**改进方向**

1. **去掉大白板白底（1 行改动的收益冠军）。** `<main>` 去掉 `bg-white / border / rounded-[24px] / shadow`，让卡片直接落在纯白 body 上；或给内容区 `bg-[oklch(0.985_0.006_75)]` 极浅底 + 卡片纯白——**用"极浅底 + 纯白卡 + paper 阴影"三层分离，比加阴影高级得多，且完全符合"纸张"隐喻**。
2. **卡片权重分三级**：
   - 主操作卡（Create / Submit / Controls）：`bg-white + border-[0.90] + shadow-paper`
   - 结果/列表卡：`bg-white + border-[0.92]`
   - 参考/诊断卡（Raw JSON）：`bg-[oklch(0.98)] + border-dashed + shadow-none`
   - Observability / Billing / GpuCatalog 的大多数卡应降级为第三级。
3. **统一 `<JsonViewer>`**：折叠（默认收起）、复制、关键字搜索、语法高亮可选、统一 `max-h-[320px]`。页面上不再出现裸露的黑色 `<pre>`。
4. **抽 `lib/unwrap.ts` + 约定 canonical 响应形状**：把 6 份重复的 `extract*` 合并为一份；与后端约定 `{ data: T }` 单一 envelope。**这是让 UI 从"兼容未知结构"回到"渲染已知结构"的工程前提**，也是后续能删掉 Raw JSON 暴露的根本。

---

### 3.2 内容组织

**问题**

- **(A) Dashboard 信息量过低。** 三张卡：Models 数量、Deployments 数量、一段 mono 说明文字（"gatewayFetch · Bearer sk-* · /v1/* · SSE streaming"）。**第三张卡没有数据**，却占了首屏 1/3 面积。
- **(B) Quick start 把 API 路径暴露给终端用户。** "POST /artifacts/blobs/init-upload"、"?orgId=" 是开发者文档内容，放在控制台首屏与产品定位不符。
- **(C) Landing 承诺的"全程可观测"没有落地。** 控制台里**零图表**。Billing 的 usage 只渲染成 `¥x.xx · N tokens · M records in range` 一行 + Raw JSON；Observability 同理。这是最大的内容组织机会——用量数据天生适合折线/柱状图。
- **(D) 列表行信息过载且未分层。** Deployments 的次行是 `id · v:xxxxxxxx · 2026/8/29 10:12:33 · idle 300s · 3m 20s elapsed`——**5 个字段全用 12px mono 同色**，扫视成本极高。Training 列表行同理（base/version/dataset/output + 时间 + error 共 4 行）。
- **(E) ID 展示策略不统一。** 有的全量 `break-all` 展示 36 字符 ULID，有的 `slice(0,8)`，Layout 里还有 `slice(0,12)`。
- **(F) 中英混排无规则。** 标题 "总览 Dashboard"、副标题 "Models · Model registry"（纯英文）、Dashboard 描述全英文、Observability 中英混排。

**改进方向**

1. **Dashboard 重构**：`Models 数` / `Deployments 数` / `本月推理花费`（复用 `getBillingRollup` 已有的 cost 逻辑，1 个请求即可）+ `部署状态分布` + `最近活动 / 闲置即将缩容的部署`。第三张卡从"说明文字"变成"真实数字"。
2. **引入轻图表**（Recharts 约 40KB gzip，或用纯 SVG 自绘避免依赖）：Billing 按日花费/token 折线、Observability 状态分布条、DeploymentDetail 状态时间轴。**项目目前零图表，这是"美感 + 信息密度"双收的最大单点。**
3. **列表行信息分层**：抽 `<ListRow>`（主行 = 名称 text-sm ink + 状态 badge + 关键规格；次行 = ID 短码 text-xs mono + 相对时间；endpointUrl / version / idle 收进 hover 展开或详情页）。
4. **ID 统一 `ab12cd34…`**（前 8 位）+ 复制按钮 + `title` 全量，不再 `break-all` 全量展示。
5. **定文案规则并写进 `AGENTS.md`**：UI 中文为主，技术标识符保留英文；补齐 Dashboard/Models/Observability 的中文描述。
6. **Quick start 改为 onboarding checklist**（上传权重 → 创建版本 → 部署 → 试跑），带完成态勾选，替代 API 路径罗列。

---

### 3.3 导航易用性

**现状**：11 个顶级路由；桌面左 rail 分 3 组（构建 Build / 运行 Operate / 治理 Govern）；移动端底部 9 项 + "…" 溢出 2 项。

**问题**

- **(A) 11 项平铺无优先级。** 分组是好设计，但组内无主次；高频主路径（总览 → 模型 → 上传版本 → 部署 → 演练场）在导航里没有任何顺序或引导体现。
- **(B) 分组标题的 tracking 过重。** rail 顶部"导航"总标题 + 3 个分组标题，全部 `font-mono text-xs tracking-[0.14em]`——**4 个全大写感的 tracking 标题挤在 220px 宽的 rail 里**，非常接近 DESIGN.md 自己禁止的 "tiny uppercase tracked eyebrow over every section"。
- **(C) rail 底部的"最新版本"卡片性价比极低。** 每次进入应用额外发 2 个请求（`/models` + `/models/:id/versions`），只为显示一个 model id 前 12 位 + 状态；且它取的是 `models[0]`（列表第一个），**并非"最新版本"——语义误导**。还占 100+px 骨架位。
- **(D) 无面包屑。** 三个详情页只有 `← Models` 文本返回，无层级位置（模型 / llama-3-70b / 版本），且返回链接命中面积小。
- **(E) 无搜索/命令面板。** 11 个路由 + 深层实体（模型 / 版本 / 部署 / 任务）无法快速跳转。
- **(F) deep-link 无反馈。** `/deployments?modelId=&versionId=` 支持预填（有 `useEffect` 同步），但**没有任何 UI 提示"已根据模型 X 预填"**——用户不知道表单为什么已经有值。
- **(G) 移动端底部栏体验问题。** 9 项横向滚动无渐隐，用户发现不了右侧内容；`snap-x snap-mandatory` 用在 tab bar 上会让相邻项吸附跳动；Billing/Observability 被藏进 "…" 里。

**改进方向**

1. **去掉 rail 顶部的"导航"总标题**，3 个分组标题减轻为 `text-[11px] font-medium tracking-[0.08em] text-ink-muted`（tracking 从 0.14em 降到 0.08em），去掉"AI eyebrow"感。
2. **删除 rail 底部的"最新版本"查询**——省 2 个请求、100px 骨架、一处语义误导。如需状态概览，放到 Dashboard。
3. **加面包屑**（详情页）：`模型 / llama-3-70b / 版本`；返回改为带图标的 text link，命中面积 ≥40px。
4. **加命令面板（⌘K）**：`cmdk` 约 4KB，收录 11 个路由 + 模型/部署/任务实体跳转。企业控制台的标准配置，也是"高级感"的低成本来源。
5. **移动端底部栏改为 5 主 tab**（总览 / 模型 / 部署 / 演练场 / 更多），"更多"用抽屉展示全量列表；去掉 `snap-mandatory`；加右侧渐隐 mask。
6. **deep-link 预填提示条**："已根据模型 llama-3-70b 预填"（可关闭）。

---

## 4. 落地优先级

### P0 — 改动小、收益最大（约 1 周）

| # | 事项 | 触及面 | 预期收益 |
|---|---|---|---|
| 1 | 大白板去白底 + 卡片三级权重 + 阴影分级 | `Layout.tsx` 1 处 + `Card` 组件 | **结构层次立刻清晰**，消除"白叠白" |
| 2 | 圆角收敛：`tailwind.config` 覆盖 `borderRadius` 默认值，禁 4px | 配置 1 处 + 约 60 处列表行 | 消除"锐角行"廉价感，且不会回潮 |
| 3 | 全站 `focus-visible` 基线 + skip-link + `nav/aside` 的 `aria-label` | `index.css` 1 处 + Layout | 键盘可达性从"部分覆盖"到"基线达标" |
| 4 | 颜色 token 化（750 处字面量 → 12 个语义类，codemod） | 全量 | 换肤/暗色模式只改一层；DESIGN 可被 lint 强制 |
| 5 | 统一 `Empty/Error/Loading/Toast` 状态组件 | 12 个页面 | **删除约 300–400 行重复**，反馈一致性 |
| 6 | 统一 H1 尺度 + 补全中文字重（`index.html`） | 17 个页面标题 + 1 处 | 消除路由切换时标题跳动；中文不再合成字重 |

### P1 — 产品感成型（约 2–4 周）

| # | 事项 | 预期收益 |
|---|---|---|
| 7 | 图标系统（lucide 子集）+ `IconButton`，替换 emoji/Unicode | 消除调性割裂；导航扫描效率 |
| 8 | `ListRow` 组件：整行可聚焦可点击 + 信息分层 | 命中面积与扫视效率 |
| 9 | 状态反馈升级：toast / `ConfirmDialog` / `<Button loading>` / 流式光标 + TTFB | 高危操作安全；专业感 |
| 10 | 图表化：Billing 按日花费、Observability 状态分布、Dashboard 概览 | **美感与信息密度双收** |
| 11 | Dashboard 重构（第三卡改"本月花费"，Quick start 改 onboarding checklist） | 首屏信息价值翻倍 |
| 12 | 面包屑 + 命令面板（⌘K） | 11 路由 + 深层实体的可达性 |
| 13 | `lib/unwrap.ts` + `JsonViewer`：收敛 envelope 兜底逻辑与 Raw JSON 暴露 | 为"渲染已知结构"铺路 |

### P2 — 打磨与扩展（1–2 月）

| # | 事项 |
|---|---|
| 14 | 动效体系：路由过渡、进入动画、状态 crossfade + reduced-motion 兜底 |
| 15 | 字体自托管 / 子集化（解决 Google Fonts 在国内的可达性风险，当前无兜底） |
| 16 | 暗色模式（token 化完成后成本大幅下降） |
| 17 | 表格组件化：排序 / 固定表头 / 空态 / 密度切换（当前 4 处手写表格） |
| 18 | 空态插画与引导流程，替代 Dashboard 的 API 路径罗列 |

---

## 5. 一句话总结

**这不是一次"重新设计"，而是一次"把已经写好的设计系统落进代码"。**

`DESIGN.md` 里 90% 的规则都是对的，问题是它们停留在 Markdown 里，没有变成 tailwind token、组件和 lint 规则。所以最高效的路径不是重画界面，而是：**先把 750 处颜色、7 种圆角、4 种错误样式、3 种 H1 收敛成 token 与组件**（P0），再补上三个当前完全缺失的表现手段——**图标、图表、动效**（P1）。这两步做完，界面会从"能用的调试台"变成"像产品的控制台"。
