---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0314-landing-composition-has-one-section-model-and-safe-public-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8e3df60d78c57baca4aabdee369609ee637213347bcd6da9bd851c716d119965
---

# Frontend ADR-0314: Landing composition has one section model and safe public navigation

## Context

Landing combines the public shell, announcement bar, locale-aware navigation, four decision sections, closing signature, and footer. It is reachable anonymously and shares session and announcement state with console surfaces.

## Decision

Shared link and footer styling has one owner. Announcements fall back silently to static copy, dismissal is keyed by announcement id, and layout reserves stable height. Public links normalize language prefixes, section numbers and footer anchors derive from LANDING_SECTIONS, POP return from calculator restores a recorded scroll offset while PUSH to root clears it, responsive navigation avoids mid-word wrapping, and duplicate or anonymous-dead console and registration exits are omitted.

## Consequences

Visitors must not see announcement errors, layout shift, wrong-language links, stale scroll jumps, duplicate primary actions, or protected-route dead ends. Reordering sections must update rail, headers, and footer anchors from the same source, and the closing signature remains outside the numbered decisions.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Landing.tsx:37`, `src/pages/Landing.tsx:38`, `src/pages/Landing.tsx:49`, `src/pages/Landing.tsx:50`, `src/pages/Landing.tsx:60`, `src/pages/Landing.tsx:61`, `src/pages/Landing.tsx:70`, `src/pages/Landing.tsx:71`, `src/pages/Landing.tsx:77`, `src/pages/Landing.tsx:78`, `src/pages/Landing.tsx:79`, `src/pages/Landing.tsx:100`, `src/pages/Landing.tsx:101`, `src/pages/Landing.tsx:102`, `src/pages/Landing.tsx:103`, `src/pages/Landing.tsx:106`, `src/pages/Landing.tsx:107`, `src/pages/Landing.tsx:121`, `src/pages/Landing.tsx:122`, `src/pages/Landing.tsx:132`, `src/pages/Landing.tsx:194`, `src/pages/Landing.tsx:197`, `src/pages/Landing.tsx:211`, `src/pages/Landing.tsx:255`, `src/pages/Landing.tsx:277`, `src/pages/Landing.tsx:278`, `src/pages/Landing.tsx:279`, `src/pages/Landing.tsx:286`, `src/pages/Landing.tsx:287`, `src/pages/Landing.tsx:288`, `src/pages/Landing.tsx:293`, `src/pages/Landing.tsx:294`, `src/pages/Landing.tsx:308`, `src/pages/Landing.tsx:325`

```text
// 导航项类串与实心胶囊、页脚链接类一律从 ./shared 取（navLinkDesktop / navLinkMobile /
// navPill / footerLink / beianLink / statusDot）—— 同一视觉角色只有一个定义处。此前这里
// 公告条内容来自平台公告板（公开端点，登录前可读）。失败/为空静默回退到
// 静态文案 —— 落地页不在访客面前亮错误态。staleTime 给足：公告是天级变更。
// 关闭态记被关公告的 id —— 新公告（不同 id）下次照常出现；无公告回退
// 静态文案时哨兵值 'static' 维持旧的"本 session 关过不再见"行为。
// AuthGate 跳过公开路径 — landing 自己验一次会话，导航才能按登录态切换；
// 顺带收下邀请链接的 ?ref= 码（ADR-0042），组织落成后由 ReferralBind 绑定。
// 从 /calculator 真回退（POP）回来时恢复离开时的滚动位：浏览器自己的 traversal 恢复只对着
// lazy 路由的骨架屏算偏移（实测 4200 被夹成 942），所以偏移由入口点击时记下、这里读一次。
// PUSH 到 '/' 只清不跳 —— 页脚/Logo 那种「回落地页」要的是页首，别让陈旧偏移劫持它。
// 分节导航轨数据 — 图号由 sectionIndex() 从 LANDING_SECTIONS 派发（content.ts），
// 与各 SectionHeader 的 index 同一真源：改节序只改那一处数组序，这里与章节头不可能
// 各报各的号。此前是两处手写 01–09，靠注释要求「两处同改」，漏一处即右缘轨与章节头
// 对不上且不报错。「算账」计算器已升级为独立公开页 /calculator，不占本页图号。
// 主权（带得走吗）→ 机制（贴个链接能跑吗）→ 对照（凭什么信）→ 价格（多少钱）→
// 开工（谁来接）。数组序即节序；各节标题键与 id 同名（landing.<id>.title）。
// 必须可点——文本路径在 `/en` 变体与中键新开上都失效，而 PublicLink 归一语言前缀。
// 块 03 的算账盒是 /calculator 的真链接，同一条判据。
/* 公告栏 — 关闭按钮按惯例置于右侧。有运营公告时渲染置顶条目（kind 徽章 +
            标题 + 可选正文 + 可选 CTA），否则沿用静态文案兜底。
            <sm 仍是单行整体截断；sm 起文案块折行、最多两行（line-clamp 结尾省略），
            长正文不再从句子中间被腰斩。两个分支共用同一换行结构，并在 sm 起预留
            两行高度（sm:min-h-14），两种内容条高相近，公告异步到达时不引入 CLS。 */
/* 内联导航 lg 起 — 标签是中文词，640–1024 排不下时会在词中折行（"功\n能"），
              故整段收进汉堡菜单到 lg；语言/主题切换是图标件，sm 起即外露 */
/* 锚点 → 裸 <a>（锚点不用翻译前缀，裸 a 正是原生跳转）；/docs 是公开路由，
                必须走 PublicLink 落 /en/*（裸 a 会让英文变体永远走不到 /en/docs）。 */
/* 注册胶囊 lg 以下不渲染（`hidden lg:inline-flex`）：390–1023 的唯一注册
                    入口必须是首屏主 CTA —— 抽屉里只有锚点 / 联系我们 / 登录，没有注册项，
                    顶栏再挂一枚就成了第二个动作（brief §3.5 的硬约束）。已登录分支的
                    「控制台」胶囊不受此限：页脚没有控制台入口，它是那一类读者唯一的路。
                    注册关闭时不渲染这枚胶囊 —— 匿名的读者能走的路只剩登录。 */
/* 四块，一块一个决定。顺序 = LANDING_SECTIONS 的数组序（content.ts 是唯一真源，
            右缘轨的图号从同一处派生）。问卷（faq）与独立收束条已撤：FAQ 的内容按主张
            分配进了块 01 的边界三段与块 04 的条款。收尾（ClosingSection）与 hero 同构
            —— 不是决定、是签名，因此不进数组、不占图号、不进右缘轨与页脚锚点。 */
// 产品列 = 四个分节锚点，与右缘轨、LANDING_SECTIONS 同一组 id。读者滚到底
// 想回到某一块时不用滚回顶部找导航。收尾块不在列里 —— 它没有图号，
// 也没有读者需要跳回去的位置。
// 资源列：观看演示（从首屏撤到此处，落地即走）+ 注册（只在未登录且注册开放
// 时出现）。`/docs` 不进页脚：它在顶栏导航有一个可点出口，页脚再放一处
// 就是同一目标两处可点（规则 3），而页脚产品列已经承担五个分节锚点。
// 公司列只剩「联系我们」：原 `/dashboard` 那一项是匿名死链（受保护路由），
// 已登录读者有导航栏的控制台入口，匿名读者点它只会撞 AuthGate。
/* 四类目标共用 footerLink —— button 版另加 text-left（左对齐栏内），
                          此前四个分支各抄一串，改焦点环只改到一部分 */
/* 图纸标题栏（title block）— 工程图右下角的签名格：TITLE / LEGAL 两格，
              发丝格分格，原备案底条收进 LEGAL 格（链接一项不少）。标签是图纸家具，
              两语言统一 EN mono；© 与备案值仍走 i18n。构建号只印在控制台页脚
              （Layout.tsx），公开页不摆内部状态，也不给一页的页面编页次。 */
```
