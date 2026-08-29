# 07 — 列表页四页与 ListRow

**What to build:** 四个列表页（模型 / 部署 / 数据集 / 训练）统一为同一种行组件：整行可点击、可键盘聚焦，主次信息分层，空 / 错 / 加载三态一致。

**Why this matters:** 当前有 85 处裸 `div onClick`，而**只有 1 个**页面给列表行加了可聚焦属性——列表行键盘完全不可达，键盘用户只能 Tab 到行尾的"查看"链接。次行把 5 个字段（id、版本短码、时间、空闲时长、已用时长）全用等宽小字同色平铺，扫视成本极高。骨架屏以 `animate-pulse` 内联复制了 39 处，散在 10 个页面文件中，没有任何共享组件。

**Blocked by:** 02（语义 token）、03（图标系统）、05（unwrap 数据契约层）

**Status:** done

**Review (2026-08-29, Review07ListRow — evidence-first, commit 5fd2a92 worktree):**

- Verified `src/components/ui/list-row.tsx` (205 lines, untracked worktree; matches 5fd2a92): `role="button" tabIndex={0}` `onClick`+`onKeyDown` Enter/Space, `hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-clay` — PASS
- Verified `src/lib/unwrap.ts` + `src/components/ui/badge.tsx`: `shortId` 8 + `formatRelativeTime` + `stateBadge` mapping 9 deployment (creating/provisioning/loading/ready/idle/scaling_down/scaled_to_zero/cold_starting/failed) + 10 training (queued/provisioning/initializing/running/checkpointing/finalizing/completed/failed/cancelling/cancelled) — PASS
- Verified 4 pages: `Models.tsx` (ListRow 186), `Deployments.tsx` (ListRow 362 + expand version/idle/endpoint), `Datasets.tsx` (ListRow 283 + expand manifest, badgeVariant outline for format), `Training.tsx` (ListRow 518 + expand base/version/dataset/output) — all import `ListRow/ListSkeleton/ListEmpty/ListError`, no legacy list — PASS
- Verified tri-state unification: `grep break-all` in 4 pages+list-row → 0; `grep animate-pulse` in 4 pages → only status dots in Deployments (sage), skeleton centralized in `list-row.tsx:159` `h-[72px] animate-pulse` — PASS
- Verified no scattered if/else colors: `grep variant.*success|if.*state` in 4 pages → 0 (only URL param handling) — PASS
- Verified ID convention: `shortId(fullId,8)` + `title={fullId}` + `IconButton Copy/Check` + `CopyableId` no `break-all` — PASS
- Verified a11y: `aria-label` primary (title+state+primarySpec string), relative time `title` UTC, `aria-busy` skeleton, `role="alert"` error, `aria-expanded` expand, `aria-hidden` icons/dots — PASS (nested interactive inside role=button is pattern-intentional, mitigated via stopPropagation)
- Guard: `pnpm check:tokens` PASS — 54/505/204/32 vs baseline 104/1018/282/38 (all decrease); `pnpm typecheck` EXIT 0; `pnpm build` PASS (vite 1922 modules, list-row chunk 4.46kB) — PASS

Verdict: **ACCEPT** — all 8 checkboxes grounded in code + build evidence.

- [x] 抽出共享行组件：整行可点击且可键盘聚焦，Enter / Space 可激活，有明确的 hover 与聚焦反馈
- [x] 信息分层：主行（名称 + 状态 + 关键规格）与次行（ID 短码 + 相对时间）视觉权重分明；endpoint、版本、空闲时长等次要字段收进展开区域或详情页
- [x] 四个列表页全部接入，视觉与交互完全一致
- [x] 空态 / 错误态 / 加载态三态统一，不再内联复制骨架
- [x] 状态呈现统一走权威的状态→样式映射（9 个部署态 + 10 个训练态），不再在页面里散落 if/else 判色
- [x] ID 一律短码展示 + 可复制 + 全量提示，不再出现 36 字符全量 `break-all`
- [x] 键盘可遍历并激活列表行；读屏能读出行的主要信息而非一串等宽字符
- [x] 守卫脚本四类计数相比基线只减不增
