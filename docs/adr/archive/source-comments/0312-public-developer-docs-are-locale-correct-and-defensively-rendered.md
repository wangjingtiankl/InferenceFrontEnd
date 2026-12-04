---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7abdacf4b10a5b114bdf6d190c632059badcb6c34aaf7142edf63a999e8c24be
---

# Frontend ADR-0312: Public developer docs are locale-correct and defensively rendered

## Context

The docs page is a public zh and /en surface outside the console layout. Its endpoint reference is fetched from the same-origin OpenAPI JSON asset at runtime, while code samples are intentional literals rather than translated locale entries.

## Decision

The page must render before login, normalize public language links, tolerate missing or thin schema fields without inventing content, and retain a failure state plus raw-spec download when the asset is unavailable. Console-return links are removed because they dead-end anonymous readers.

## Consequences

Anonymous and English readers must receive a complete public experience, schema optionality cannot become undefined UI, missing assets must be diagnosable, and tests must distinguish real rendered spec copy from paths merely present in code-sample literals.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/docs.test.tsx:1`, `src/pages/docs.test.tsx:163`

```text
// /docs 公开文档页 — 端点参考运行时 fetch /openapi.json（同源静态资产）。
// 端点参考不渲染（代码片段字面量里的路径不算 —— 断言只在规范数据里出现的文案）
```

### `src/pages/Docs.tsx:1`, `src/pages/Docs.tsx:25`, `src/pages/Docs.tsx:418`

```text
/**
 * /docs — 公开开发者文档页（zh + /en/docs 变体）：教外部开发者端到端调用
 * 平台 API —— quickstart（建密钥 → 选模型 → 首发请求）、curl/Python/Node
 * 示例、核心概念（认证与模型寻址 / 流式响应 / 错误与重试 / 异步任务）、
 * 端点参考。端点参考运行时取 /openapi.json（同源静态资产，CSP
 * connect-src 'self' 覆盖），字段瘦弱 —— 全部防御式渲染，缺席字段不渲染；
 * 文件缺席时显示失败态并回退到原始规范下载。公开路由（PUBLIC_PATHS），
 * 不进 ROUTE_MANIFEST，不带控制台 Layout。
 */
// ─── 代码片段（字面量，不走 i18n）────────────────────────────────────────────
/* 6. 页脚 — 原始规范下载。两处「回控制台」可点元素（页眉 pill 与这里）一并删掉：
          /docs 是公开页，登录之前可读，指向受保护路由 /dashboard 的入口对匿名读者
          是死链（撞 AuthGate 回 /login）。已登录读者从导航栏进控制台，未登录读者读文档
          不需要控制台 —— 两个键 `docs.nav.console` / `docs.footer.backConsole` 随之删除。 */
```
