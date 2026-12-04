---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0401-landing-hero-exposes-one-auth-aware-primary-action.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: acaf5da0c929b8abd6a14d22311bfef9e96140c58d781aa94df8eaaf528fe3eb
---

# Frontend ADR-0401: Landing hero exposes one auth-aware primary action

## Context

hero.tsx is the first landing section and owns its primary CTA.

## Decision

Render one primary action whose label and destination come from the shared auth-aware CTA contract; do not add a competing conversion button.

## Consequences

The first screen has a clear action and signed-in versus signed-out routing stays consistent with navigation.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/hero.tsx:2`, `src/pages/landing/hero.tsx:3`, `src/pages/landing/hero.tsx:4`, `src/pages/landing/hero.tsx:5`, `src/pages/landing/hero.tsx:6`, `src/pages/landing/hero.tsx:80`

```text
// 首屏只有一个可点动作：主 CTA（`usePrimaryCta` 的分叉，匿名 /register / 已登录深链
// /deployments?new=1）。原来的「演示卡」「观看演示」「直接找我们聊 →」都已撤掉：
// 前两者是全页第二视觉重心 / 第二个动作，后者读起来像身份宣告。观看演示留在页脚资源列，
// 微信入口归块 05 的项目制那一支。撤掉第三个 CTA 之前，390 下主 CTA 的
// getBoundingClientRect().top 是 −259px（滚出首屏）。
/* 首屏唯一可点动作 —— 匿名 /register，已登录深链 /deployments?new=1
            （`usePrimaryCta` 与块 04 / 块 05 共用的同一根分叉，见 shared.tsx 的理由）。
            「观看演示」与「接项目」两个旧 CTA 撤掉：前者让首屏有三个可点目标，390 下
            主 CTA 掉到 top = −259px（§3.3）；后者读起来像身份宣告。观看演示降级到
            页脚资源列（落地即走），微信入口归块 05 的项目制那一支。 */
```
