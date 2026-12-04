---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4113c6e6eacf26a597d738123f679d3f934c45331ae7abddc32df5d3f4c0b5a5
---

# Frontend ADR-0311: Deployment creation deep links are one-shot verbs on the real list route

## Context

Landing and calculator calls to action enter the deployment list with query state. A previous /deployments/new link was captured by the detail route and fetched id new, producing a 404 despite green static checks.

## Decision

The target is the list route plus registered query parameters. new opens the wizard and is immediately removed with replace so refresh cannot retrigger it, while modelId and versionId remain as preselection values. Empty lists and changing same-route deep links open the wizard through render-time state adjustment, and the primary split button keeps expert mode secondary.

## Consequences

Every CTA must resolve without a detail path parameter, deep links must survive navigation without creating a false entity id, and tests must compare the full CTA target set rather than assume there is only one call site.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deploy-cta-target.test.tsx:5`, `src/pages/deploy-cta-target.test.tsx:6`, `src/pages/deploy-cta-target.test.tsx:26`, `src/pages/deploy-cta-target.test.tsx:45`, `src/pages/deploy-cta-target.test.tsx:72`, `src/pages/deploy-cta-target.test.tsx:86`

```text
// 这里把两个调用点收成一处断言：落点是 ROUTE_MANIFEST 里的列表路由 + 已注册的深链参数，
// 且 matchRoutes 解析不出任何路径参数（解析出来就说明掉进了 `/:id` 明细路由）。
// 视觉层与网络层不进 jsdom 断言面（与 landing 其余两套测试同款 stub）。
/** 控制台索引路由表 —— App.tsx 由同一份 ROUTE_MANIFEST 派生。
 *  明细路由（deployments/:id 等）刻意不在表内：命中它才会被误接成详情页。 */
/** 部署 CTA 的落点集合：落地页上有三处（首屏、块 04 价格卡、块 05 自助支），
 *  它们是同一个动词的三次出现，共用 `usePrimaryCta` 一根分叉 ——
 *  所以这里断言的是「全部落点彼此相同且是真路由」，不是「只有一个」。
 *  2026-10-18 前落地页只有价格卡一处，故当时断的是「恰好一个」；改断言后
 *  「某处落点被改成分叉」仍会红（集合里有第二个不同值）。 */
/** 落点判定：必须解析成某条控制台索引路由，且解析不出路径参数。
 *  带参数即说明它掉进了 `deployments/:id` 这类明细路由（事故当天就是这条）。 */
```

### `src/pages/Deployments.tsx:45`, `src/pages/Deployments.tsx:46`, `src/pages/Deployments.tsx:47`, `src/pages/Deployments.tsx:51`, `src/pages/Deployments.tsx:57`, `src/pages/Deployments.tsx:58`, `src/pages/Deployments.tsx:59`, `src/pages/Deployments.tsx:60`, `src/pages/Deployments.tsx:101`

```text
// An empty list forces the wizard open. Adjusting the state during render
// (React's "reset when a source changes" idiom) opens it in the same commit
// instead of paying an extra render pass; the user can still close it.
// 同路由深链（如落地页 CTA → ?new=1）：参数变化时确保向导展开
// `new` is a ONE-SHOT VERB, not a pre-selection: it opens the wizard and
// is then stripped from the URL with a `replace` (no history entry), so a
// refresh does not re-trigger it. `modelId`/`versionId` stay in the URL —
// they pre-select, they do not act.
/* 首位动作 split button — 主区展开向导；⌄ 菜单收纳次要动作（专家模式），Vercel Add New 同款 */
```
