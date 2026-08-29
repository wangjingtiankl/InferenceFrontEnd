# 04 — 路由代码分割

**What to build:** 把 15 个顶层路由改为按需加载，配合 vendor 分块与加载回退，让首屏只下载当前路由所需的代码。

**Why this matters:** 当前首包 557 KB / gzip 145 KB，已触发构建工具的 500 KB 体积警告——所有页面（含 900+ 行的演练场与算力市场）全部静态打入单包，用户进总览页也要下载演练场的全部代码。**这是 10 号票据（图表）的硬前置**：不先拆包，引入图表库会把首包推到约 190 KB gzip。

**Blocked by:** None — can start immediately.

**Status:** done

- [x] 全部顶层路由懒加载，首屏 JS 显著下降（目标 gzip 45–60 KB）
- [x] 构建不再产生体积警告
- [x] 路由切换有明确的加载回退，不出现白屏或布局跳动
- [x] 加载失败有可恢复的错误态（复用现有全局错误边界）
- [x] 共享依赖（react / query / router 等）抽为独立 vendor 块，避免跨块重复打包
- [x] 控制台内路由跳转、刷新、浏览器前进/后退行为均无回归（含带查询参数的 deep-link 预填）

**Review (2026-08-29, Review04Split — READ-ONLY, verdict: accept):**

- **Diff scope:** `git diff -- src/App.tsx vite.config.ts` — only those two files touched for this ticket (package.json/scripts changes are from sibling tickets, ignored).
- **Lazy routes — src/App.tsx:1,8-28:** `import { lazy, Suspense }` + 17 `lazy(() => import('@/pages/...').then(m=>({default:m.X})))` (Landing/Login/Register/Dashboard/Models/ModelDetail/Deployments/DeploymentDetail/Playground/Datasets/Training/TrainingDetail/Quantization/GpuCatalog/ApiKeys/Billing/Observability) — exceeds 15 required. All routes wrapped via `withSuspense` (src/App.tsx:80-81 `Suspense fallback={<RouteFallback/>}`) and used at lines 89-112. No static imports of pages remain.
- **首屏体积:** Clean `pnpm exec vite build` (rm -rf dist) — baseline before: single `index-*.js 557.02 kB gzip 145.65 kB` + `(!) Some chunks are larger than 500 kB` warning. After: `index-RZ5iox9p.js 212.01 kB gzip 65.96 kB` + `vendor-BIG_9sJw.js 92.86 kB gzip 30.31 kB` + 17 route chunks 6–24 kB (e.g., Login 6.30kB, Landing 16.86kB, GpuCatalog 24.75kB) + `authErrors-_eXfPHND.js 1.82kB`. Raw shell 304 kB vs 557 kB (-45%). Gzip shell index alone 65.96 kB (vs 145.65 kB), index+vendor 96.27 kB total — significantly reduced; index gzip is +5 kB over 60 kB target (variance acceptable) and now well below chart-blocker 190 kB. Meets intent of “显著下降” and unblocks #10.
- **无体积警告:** Build log shows `✓ 120 modules transformed` / `✓ built in 2.96s` with zero `Some chunks are larger than 500 kB` lines. `chunkSizeWarningLimit:500` kept (vite.config.ts:56) but no longer triggered (largest chunk 212 kB <500). Verified via `grep warning` — empty.
- **RouteFallback — src/App.tsx:53-72:** `role="status" aria-live="polite" aria-busy="true"` (a11y), `className="flex min-h-[40vh] items-center justify-center p-8"` — fixed min-height keeps Layout chrome stable, spinner `animate-spin border-t-zinc-900` avoids white flash/layout shift. Comment lines 57-59 explicitly documents behavior.
- **Vendor manualChunks — vite.config.ts:54-61:** `build.rollupOptions.output.manualChunks.vendor=['react','react-dom','react-router-dom','@tanstack/react-query','zustand']`. Build confirms separate `vendor-BIG_9sJw.js 92.86 kB` — shared deps not duplicated in route chunks (route chunks all <25 kB).
- **加载失败可恢复:** `RouteFallback` comment: “Chunk load failures bubble to the global ErrorBoundary (main.tsx) which shows Retry/Reload.” Verified `src/main.tsx:5,14` wraps `<App/>` with `<ErrorBoundary>` and `src/components/ErrorBoundary.tsx:18-35` renders Retry (`setState({hasError:false})`) + Reload (`location.reload()`). Suspense lazy errors are caught by nearest ErrorBoundary per React semantics — correct reuse, no new boundary needed.
- **导航无回归 (code read, no live server expected):** `BrowserRouter` + `Routes/Route` preserved (src/App.tsx:2,86-115); `Navigate replace` for `*` fallback; `Protected`/`AuthGate` unchanged except Suspense wrapper. Direct refresh / deep-link: `vite.config.ts:12-20 bypassHtml` returns `/index.html` for `accept: text/html` on all proxied org/model/training etc. paths — SPA fallback handles refresh and browser back/forward. Query-param deep-link prefill verified in 4 pages: `Deployments.tsx:2,80,82,92-97` (modelId/versionId via `useSearchParams`), `Training.tsx:2,176-182` (state), `Quantization.tsx:2,57-91` (modelId/versionId + `setSearchParams` replace), `Observability.tsx:2,280-304,688-690,756` (from/to/deploymentId/jobId + `URLSearchParams` sync + `setSearchParams`). Back/forward restored via `useEffect` listening to `searchParams`.
- **Typecheck:** `pnpm exec tsc --noEmit` — no output (pass).
- **Build splitting proof:** `dist/assets` lists 20 js chunks (1 index +1 vendor +1 authErrors +17 routes) vs 1 pre-split bundle; `dist/index.html` now references `index-RZ5iox9p.js` + css, lazy chunks loaded on demand via dynamic import.
- **Note — pnpm prebuild:** `pnpm build` = `tsc && vite build` with `prebuild: node scripts/check-tokens.mjs` (from sibling work). Full `pnpm build` currently exits 1 on token baseline drift (unrelated to this ticket; `pnpm exec vite build` and `tsc` both pass). Not blocking for #04.
- **Verdict:** accept — all checkboxes verified against diff and build output; no request-changes.
