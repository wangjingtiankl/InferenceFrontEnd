# 18 — 空态与引导

**What to build:** 为各列表页与数据页提供有引导价值的空态，替代当前的"一段说明文字"或"什么都没有"。

**Why this matters:** 空态是新用户第一次进入每个模块时看到的界面，决定了他是否知道下一步该做什么。目前要么是空白，要么是一段内部实现说明（总览页甚至罗列 API 路径），完全没有承载引导价值——这是首屏与首次体验中被浪费掉的最大机会。

**Blocked by:** 14（契约收紧）、12（总览页重构，首个消费方）

**Status:** done

- [x] 统一空态组件：标题、说明、主行动按钮，视觉语言与卡片体系一致
- [x] 区分"从未创建"与"筛选无结果"两种空态——后者必须提供清除筛选的入口（否则用户会以为系统坏了）
- [x] 主要模块（模型 / 部署 / 数据集 / 训练）的空态提供明确的下一步引导
- [x] 插画或装饰图形对读屏隐藏，不干扰信息获取
- [x] 与加载态、错误态构成完整三态，视觉语言一致、可互换
- [x] 空态的主行动按钮键盘可达且命中面积足够

**Implementation:** src/components/ui/empty-state.tsx (EmptyState/EmptyStateSkeleton/EmptyStateError), upgraded ListEmpty/ListError/ListSkeleton via EmptyState, illustration aria-hidden, filtered variant with onClearFilters, Models/Deployments/Datasets/Training guided empties with min-h-11 primary actions. Verified pnpm typecheck && pnpm build && pnpm check:tokens PASS.
