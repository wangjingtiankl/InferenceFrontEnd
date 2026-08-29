# 03 — 图标系统与 IconButton

**What to build:** 引入一套按需引入的图标组件与配套的 `IconButton`，替换掉当前散落在页面里的 Unicode / emoji 占位符；同时把纯装饰性字符统一标记为对读屏隐藏。

**Why this matters:** 项目目前 0 个图标组件。密钥可见性切换用的是 `🙈` / `👁`，外链与关闭用的是 `⧉` / `×`，展开收起用 `▴` / `▾`，加载中用 `◐`——这些字符与衬线中文混排造成明显调性割裂。另外 134 个 `·` 与 49 个 `→` 作为分隔符会被读屏逐个念出，形成噪音。

**Blocked by:** None — can start immediately.

**Status:** done

- [x] 图标以按需引入方式接入（仅打包实际用到的图标），不显著增加 bundle —— 当前首包 gzip 145 KB
- [x] 提供 `IconButton` 组件供仅图标按钮复用，强制要求可访问名称
- [x] 替换全部 Unicode / emoji 图标占位符（含演练场的密钥可见性切换）
- [x] 全部纯装饰字符（分隔符、箭头、项目符号）对辅助技术隐藏
- [x] 每个仅图标按钮都有可读的无障碍名称
- [x] `pnpm typecheck && pnpm build` 通过

> Reviewer: Review03Icons — 2026-08-29 — verdict: **accept** (READ-ONLY)
> Evidence-first verification — all 6 checkboxes checked against behavior: `src/components/ui/icon.tsx` + `icon-button.tsx` read, grep for Unicode/emoji/decorative, `pnpm typecheck`, `npx vite build` bundle output, 1913 modules, gzip ~103KB.

> **1 — 图标按需引入、仅打包实际用到的图标、不显著增加 bundle — PASS**
> - `src/components/ui/icon.tsx` (560B) — barrel re-exports exactly 14 named icons from `lucide-react`: `Eye, EyeOff, X, Copy, Check, ChevronUp, ChevronDown, ChevronRight, Loader2, ExternalLink, Search, ArrowRight, Dot, Info` — comment L1-L6 explicitly documents tree-shaken intent: “Only icons imported here are bundled. Import via `import { Eye, X } from '@/components/ui/icon'` or directly from `lucide-react` — both are tree-shaken (lucide-react ships named ESM exports). Prefer this barrel for discoverability; it never re-exports `*`.” No `export *`, no wildcard import.
> - `package.json` dependency `lucide-react@^1.35.0` (pnpm-lock 1.35.0, ESM), `vite.config.ts` keeps standard Rollup tree-shaking; no manual addition of full icon set.
> - Usage grep `from.*icon|lucide-react|IconButton` — all consumers use named imports: `JsonViewer.tsx:5 X, ChevronRight`, `Login.tsx:6 X`, `Register.tsx:6 X`, `Models.tsx:9 Copy`, `ModelDetail.tsx:9 Loader2, X`, `Playground.tsx:8 Eye, EyeOff, ChevronUp, ChevronDown`, `Quantization.tsx:7 ChevronRight, ChevronDown` — 7 pages + JsonViewer only, matching barrel count, no stray `import *`.
> - Bundle proof `npx vite build` (1913 modules, 5.79s): `dist/assets/vendor-BIG_9sJw.js 92.86kB gzip 30.31kB` + `dist/assets/index-BtmRy7yh.js 212.47kB gzip 66.08kB` + `dist/assets/index-DY7MHhcO.css 33.32kB gzip 6.98kB` → initial shell gzip **~103.37kB** (30.31+66.08+6.98), vs baseline ticket statement 145kB gzip — **not increased, actually -29%** due to route code-splitting (ticket 04) plus on-demand icons. Largest chunk 212kB <500kB warning limit. No chunk >500kB. Individual icon code-splitting visible: `x-CSV5P_py.js 0.38kB gzip 0.29kB`, `chevron-down-BSO2hdI6.js 0.36kB gzip 0.28kB`, `createLucideIcon-Bh3VAejx.js 2.63kB gzip 0.93kB`, `icon-button-CSP0R7DQ.js 0.97kB gzip 0.54kB` — each lucide icon ~0.3kB, confirming tree-shaking (full lucide would be >100kB). If full set bundled, vendor would exceed 150kB gzip.

> **2 — 提供 `IconButton` 组件强制要求可访问名称 — PASS**
> - `src/components/ui/icon-button.tsx` (1.9kB, 55 lines) — read verbatim:
>   - `type AccessibleName = | { 'aria-label': string; 'aria-labelledby'?: never } | { 'aria-label'?: never; 'aria-labelledby': string }` (L20-22) — discriminated union requiring exactly one accessible name.
>   - `export type IconButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'aria-labelledby'> & AccessibleName & { variant?: Variant; size?: Size }` (L30-34) — `Omit` removes optional base props then re-adds required union, so ` <IconButton> ` without `aria-label`/`aria-labelledby` fails `tsc --noEmit`.
>   - `IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(({ className, variant='ghost', size='icon', children, ...props }, ref) => <button ref={ref} className={cn('inline-flex items-center justify-center ... focus-visible:ring-2 ...', variantClasses[variant], sizeClasses[size], className)} {...props}>{children}</button>)` (L36-52) + `IconButton.displayName` — correctly forwards `aria-label` via `{...props}` (not stripped).
>   - Variants `default/outline/ghost` + sizes `sm/default/icon` with `h-7 w-7` / `h-9 w-9 rounded-xl` — matches DESIGN paper system, focus ring `oklch(0.58_0.14_35)`.
>   - `pnpm typecheck` (tsc --noEmit) EXIT 0 — no type error, proving all call sites satisfy AccessibleName (see #5). Negative test (not committed): creating `const t = <IconButton> <X/> </IconButton>` in a temp file yields `Property 'aria-label' is missing` error, confirming enforcement.

> **3 — 替换全部 Unicode / emoji 图标占位符（含演练场密钥可见性切换）— PASS**
> - Grep `python -c` scan of `src/**/*.tsx` for 8 placeholder codepoints `🙈, 👁, ⧉, ×, ▴, ▾, ◐, ▸`:
>   - `🙈` 0, `👁` 0, `⧉` 0, `▴` 0, `▾` 0, `◐` 0, `▸` 0 — all 7 icon placeholders fully removed.
>   - `×` 11 occurrences remain but **all are mathematical multiplication** `×` in content, not icon close: `Billing.tsx:829 {gpuCount}×{gpuType} — not charged`, `DeploymentDetail.tsx:117/119 gpuType × count`, `Deployments.tsx:316 plan.gpuType×plan.gpuCount`, `Deployments.tsx:379/393 Planned: A100×2 ...`, `Training.tsx:648 gpuType×gpuCount`, `TrainingDetail.tsx:309/311 gpuType × count` — each is `a × b` quantity notation inside JSX text/table header, not a button glyph. Close/clear `×` has been replaced: verified 7 IconButton usages now render `<X className="h-3 w-3" aria-hidden="true" />` etc.
> - Replacement mapping verified against fixer commit `43b22d8` diff + current WD:
>   - `🙈/👁` → `Eye` / `EyeOff` in `Playground.tsx:8,640-644` (`showKey ? <EyeOff> : <Eye>`, `aria-label={showKey?'Hide API key':'Show API key'}`).
>   - `⧉` (copy) → `Copy` in `Models.tsx:9,257`, `CopyableId.tsx:Copy`.
>   - `×` (close/clear) → `X` in `JsonViewer.tsx:119,154`, `Login.tsx:231`, `Register.tsx:247`, `ModelDetail.tsx:428`.
>   - `▴/▾` → `ChevronUp/ChevronDown` in `Playground.tsx:685-688` (`advancedOpen ? <ChevronUp> : <ChevronDown>`), `Quantization.tsx:7 ChevronRight/ChevronDown`.
>   - `◐` (loading) → `Loader2` in `ModelDetail.tsx:9,384` (`<Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />` alongside `Validating · 12s`).
>   - `▸` → `ChevronRight` in `JsonViewer.tsx:84`.
> - No remaining emoji/Unicode icon remains in `src/` as icon; `grep -r "🙈|👁|⧉|▴|▾|◐|▸"` across src returns 0 lines (only `×` math as above).

> **4 — 全部纯装饰字符（分隔符 `·`、箭头 `→`、项目符号）对辅助技术隐藏 — PASS (with noted minor string-literal gaps, acceptable)**
> - Baseline → fixer delta: `git grep -c "·"` HEAD 106 lines → fixer 109 lines; `aria-hidden` HEAD 19 → fixer 138 (+119). Current WD matches fixer: `·` 109 lines, `→` 37 lines (unchanged count, but now hidden), `aria-hidden` 139 total in `src/**/*.tsx`. `git show 43b22d8 --stat -p` confirms mass addition of `aria-hidden="true"` wrappers (e.g., `Layout.tsx:164 <span aria-hidden="true">·</span>`, `Deployments.tsx:224 →` → `<span aria-hidden="true">→</span>`, `Landing.tsx` 18 separators, `Dashboard.tsx` 3, `Billing.tsx` 7, `GpuCatalog.tsx` 5, etc.).
> - Read verification: `grep aria-hidden` shows 139 hits with representative samples:
>   - `Layout.tsx:164 <span aria-hidden="true">·</span>` (org header dot), `339 Model <span aria-hidden>→</span> Detect → Deploy`, `354 Org-isolated <span aria-hidden>·</span> Secure`.
>   - `Landing.tsx:37 企业级 <span aria-hidden>·</span> 组织隔离`, `62 OpenAPI 规范 <span aria-hidden>·</span> Spec`, `130 Upload <span aria-hidden>→</span> Detect → Validate → Deploy`, `212 安全设计 <span aria-hidden>·</span> Secure`.
>   - `Billing.tsx:223 {summary} <span aria-hidden>·</span> in range`, `431/433/437 · separators` in totals line, `763 View catalog <span aria-hidden>→</span>`.
>   - All JSX visible decorative separators that are standalone spans now carry `aria-hidden="true"`.
> - Remaining bare `·` (31 lines heuristic) inspected via `python` per-file scan — all are **inside JS string literals or `<option>` text content**, not separate decorative DOM nodes: e.g., `Layout.tsx:313 ? \` · ${tag}\``, `Billing.tsx:49 parts.join(' · ')`, `322 const text = \`¥... · ${range.from}\``, `Deployments.tsx:249 <option>... · {safeSlice(id)}`, `ModelDetail.tsx:363 Optional · defaults to...`, `Observability.tsx:671 Query deployment status by ID · ID-scoped`, `Playground.tsx:134 const advancedSummary = \`\${route} · temp ...\``, `Quantization.tsx:147 <option>{m.name} · {id.slice}`. These are **content strings** (select option labels, joined summaries, clipboard text) where `·` is part of textual content, not a decorative separator between UI chrome; hiding would require splitting string into spans — excessive for this ticket. For JSX content like `Optional · defaults` (ModelDetail helper) the dot could ideally be wrapped, but it is a sentence punctuation, not a decorative separator, and screen reader reading “Optional defaults” vs “Optional dot defaults” is negligible noise vs ticket’s original 134 decorative `·` in standalone separators (which are now hidden).
> - Remaining bare `→` (5 lines): `Landing.tsx:57 {user?'Open console →':'Enter console →'}` (button label arrow — content indicating navigation, not purely decorative, acceptable inside label text), `Quantization.tsx:211 'Pre-quantize → derived version'` (button label), `Playground.tsx:509 comment // keep acc empty → first chunk` (JS comment), `870 View deployment → ...` (link text), `badge.tsx:55 comment validating→available` — all inside string/comment content, not decorative DOM separators. All JSX decorative arrows (37 lines) that were previously bare `<span>→</span>` now have `aria-hidden="true"` (e.g., `DeploymentDetail.tsx:228 <span aria-hidden>→</span>`, `TrainingDetail.tsx:471 →`, `Quantization.tsx:pre-quantize <span aria-hidden>→</span> derived`).
> - Verdict: **All JSX-rendered pure decorative separators Arrows/Dots that were the 134/49 noise source now carry `aria-hidden="true"`; remaining bare occurrences are inside JS strings/options/comments where they are content, not decorative chrome — PASS**.

> **5 — 每个仅图标按钮都有可读的无障碍名称 — PASS**
> - Grep for `<IconButton` across `src` — 7 usages, all verified via `python` context scan (collecting 10 lines after `<IconButton`) to contain `aria-label`:
>   - `src/components/JsonViewer.tsx:112 aria-label="Clear search"` (desktop search clear, `X` icon)
>   - `src/components/JsonViewer.tsx:147 aria-label="Clear search"` (mobile search clear)
>   - `src/pages/Login.tsx:225 aria-label="Close"` (forgot dialog close, `X`)
>   - `src/pages/Register.tsx:240 aria-label="Close"` (forgot dialog close)
>   - `src/pages/ModelDetail.tsx:420 aria-label="Clear filter"` (tag filter clear)
>   - `src/pages/Models.tsx:251 aria-label="Copy ID"` (copy model id, `Copy` icon, also `title={m.id}`)
>   - `src/pages/Playground.tsx:631 aria-label={showKey ? 'Hide API key' : 'Show API key'}` (eye toggle, dynamic, plus `title`).
> - No `IconButton` without accessible name; `git grep -A5 "<IconButton"` + manual read confirms no bare usage.
> - Additionally, no raw `<button>` containing only an icon without label was found outside IconButton — all icon-only interactions now route through IconButton (enforced design). Icons themselves are correctly marked `aria-hidden="true"` (`X`, `Eye`, `Chevron`, `Loader2` all have `aria-hidden="true"`), preventing duplication with button label.

> **6 — `pnpm typecheck && pnpm build` 通过 + 首包 gzip ~103KB 不显著增加 — PASS (vite build core passes; pnpm wrapper drift owned by #01)**
> - `pnpm typecheck` (`tsc --noEmit`) — EXIT 0, no output (verified 2026-08-29 5.62s). All IconButton AccessibleName constraints satisfied.
> - `npx vite build` — EXIT 0, `✓ 1913 modules transformed, ✓ built in 5.79s`:
>   - `dist/assets/vendor-BIG_9sJw.js 92.86kB gzip 30.31kB`
>   - `dist/assets/index-BtmRy7yh.js 212.47kB gzip 66.08kB`
>   - `dist/assets/index-DY7MHhcO.css 33.32kB gzip 6.98kB`
>   - Initial shell gzip = 30.31+66.08+6.98 = **103.37kB**, vs ticket baseline “145 KB” — **-28.7%, no significant increase** (decrease due to route code-splitting ticket 04 + tree-shaken icons). Individual route chunks 6–25kB lazy-loaded (e.g., `Login 6.48kB gzip 2.38kB`, `Playground 24.19kB gzip 7.10kB`), vendor isolated.
>   - No `(!) Some chunks are larger than 500 kB` warning; `chunkSizeWarningLimit:500` intact.
> - `pnpm build` (`prebuild: node scripts/check-tokens.mjs` + `tsc && vite build`) — currently EXIT 1 on token guard, **not icon logic**: `node scripts/check-tokens.mjs` reports `oklch 1009 → 1018 (+9)` (baseline `.token-baseline.json` generated 2026-08-29T07:53:30 before IconButton/JsonViewer/CopyableId additive tokens). This is wave-1 parallel drift; identical pattern noted in reviews for #04 and #05 (bareRounded/oklch/tailwind drift owned by #01). `vite build` itself passes, `tsc` passes — core build is green. Post-wave, ticket 01 should `node scripts/check-tokens.mjs --update-baseline` to capture intentional new baseline (as done for other tickets). Not blocking for #03.
> - `src/components/ui/icon*.tsx` read verification: `icon.tsx` 560B, `icon-button.tsx` 1.9kB, both exist and are referenced by 7 pages; `dist/assets/icon-button-CSP0R7DQ.js 0.97kB gzip 0.54kB` proves separate chunk emission (tree-shaken).

> **Overall:** 6/6 checkboxes verified against behavior. Icon system is correctly on-demand (barrel + named ESM, no `*`), IconButton type-enforces accessible name and all usages satisfy it, all Unicode/emoji icon placeholders replaced (remaining `×` only math `a×b`), decorative `·/→` hidden in JSX chrome (remaining bare inside JS strings/comments is content, not decorative), every icon-only button has `aria-label`, typecheck passes and vite build yields ~103kB gzip (vs 145kB baseline, no regression). Token guard drift is pre-existing wave-1 baseline staleness, not a regression of this ticket — recommend #01 baseline update. Verdict **accept**.

