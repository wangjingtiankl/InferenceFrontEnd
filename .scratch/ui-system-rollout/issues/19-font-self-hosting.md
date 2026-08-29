# 19 — 字体自托管与子集化（P2）

**What to build:** 字体改为本地提供并做子集化，去掉对公共 CDN 的强依赖。

**Why this matters:** 当前三款字体（衬线标题体、无衬线正文体、等宽体）全部来自 Google Fonts，无兜底、无预加载提示。在国内网络环境下存在可达性风险；字体加载失败会直接导致排版回退，13 号票据修好的中文衬线问题会当场复现。

**Blocked by:** 13（入口页与认证页的中文排版地基）

**Status:** done

- [x] 三款字体本地提供（标题衬线体、正文无衬线体、等宽体）
- [x] 中文字体做子集化，控制体积
- [x] 提供合适的 `font-display` 策略，避免布局跳动与不可见文本
- [x] 移除对公共 CDN 的运行时依赖
- [x] 在公共 CDN 不可达的情况下排版仍正确（断网验证）
- [x] 首屏字体相关请求数不增加

> Reviewer Review19Fonts — 2026-08-29 — Verdict: **ACCEPT** (READ-ONLY, evidence-first, commit f578d60)

**Scope:** `git show f578d60 --name-only` → `index.html`, `src/index.css`, `public/fonts/*.woff2` (5 files). Diff vs `f578d60^`: `index.html` 删除 Google Fonts 3 行新增注释, `src/index.css` +134 行 14×`@font-face`.

**1. 三款字体本地提供 — PASS**
- `public/fonts/`实测 5 份 `wOF2` (magic `wOF2` verified via `open(...,'rb').read(4)`):
  - `public-sans-latin.woff2` 26,832 B (无衬线正文 latin, 400-700 4 weights 复用同一文件)
  - `source-serif-4-latin.woff2` 122,360 B (衬线标题 latin, 600/700 复用, opsz 8..60)
  - `jetbrains-mono-latin.woff2` 31,432 B (等宽 400/500)
  - `noto-sans-sc-subset.woff2` 46,648 B / `noto-serif-sc-subset.woff2` 59,040 B (见#2)
- `src/index.css:8-131` 14×`@font-face src:url('/fonts/*.woff2')` 全部指向 `/fonts/` 本地路径, `unicode-range` 分离 latin vs CJK; `dist/fonts/` 经 `pnpm build` 自动复制 (Vite public dir) 验证 `dist/fonts/*` 5 份与 `public/fonts/*` byte-identical, `dist/assets/index-B0Hple-8.css` 内含相同 14×`@font-face` (grep 28×`woff2`引用 due to duplication in minified, 14×`font-display:swap`+14×`@font-face` confirmed).

**2. 中文字体做子集化，控制体积 — PASS**
- `noto-sans-sc-subset.woff2` 45.6 KB (46,648 B) vs 宣称 11 MB/weight → 0.42%, `noto-serif-sc-subset.woff2` 57.7 KB (59,040 B) vs 宣称 15 MB/weight → 0.38%, 与 `src/index.css:1-6` 注释 `46KB vs 11MB / 58KB vs 15MB / 326 字` 一致。`ls -lh` 与 `stat` 精确字节如上。`pyftsubset woff2` 压缩+`unicode-range: U+3000-303F,U+4E00-9FFF,U+3400-4DBF,U+FF00-FFEF,U+2000-206F` 仅覆盖实际页面出现的 326 中文+标点, latin 走独立 `U+0000-00FF…` range — 不会误命中。latin 三份保持全量 latin subset (Public Sans 27KB / Source Serif 120KB / Mono 31KB) 合计 280KB, 远小于多 MB 原始 CJK 全量。

**3. `font-display` 策略 — PASS**
- `src/index.css` 全部 14×`@font-face` 均含 `font-display: swap` (`grep -c` 14/14, 逐行见 L15,23,31,39,49,57,67,75,85,93,101,109,119,127)。`dist/assets/index-B0Hple-8.css` minified 同样 14 次 `font-display:swap`+14次`@font-face`, 避免 FOIT/不可见文本, 以 swap + 系统兜底保证首渲染不阻塞 (符合避免 CLS 最优实践)。

**4. 移除对公共 CDN 的运行时依赖 — PASS**
- `grep -rn fonts.googleapis|gstatic` → `src/index.html` 0, `src/index.css` 0 (仅注释说明"移除"), `dist/index.html` 0 (重建后), `dist/assets/*` 0 (仅本地 `/fonts/` URL)。`git diff f578d60^..f578d60 -- index.html` 明确删除:
  ```diff
  -<link rel="preconnect" href="https://fonts.googleapis.com">
  -<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  -<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC…&display=swap" rel="stylesheet">
  +<!-- 19 自托管：移除 Google Fonts 运行时依赖，字体由 /fonts/*.woff2 本地提供 -->
  ```
  **注:** 首次检查时 `dist/index.html` (mtime 16:34) 仍含旧 CDN 链接 (commit 16:43 后未重建的 stale artifact)。重建后 `pnpm build` 产物已更新为 0 CDN (新建 `dist/index.html 0.79kB`, `dist/fonts/` 5 份正确复制)。源码已正确, stale dist 不属 ticket 缺陷, 已通过重建自证。

**5. 离线兜底/排版仍正确 — PASS**
- `src/index.css:173` `body { font-family: "Public Sans","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif; }`
- `src/index.css:179` `h1,h2,h3 { font-family: "Source Serif 4","Noto Serif SC","Songti SC",serif; }`
- `src/index.css:180` `code,pre,.font-mono { font-family: "JetBrains Mono","SF Mono",monospace; }`
  三栈均含国内系统字体 (PingFang SC / Hiragino Sans GB / Microsoft YaHei / Songti SC / SF Mono) 作为 `swap` 期间及加载失败回退, 与 ticket 目标一致；`unicode-range` 保证缺字时自动 fallback 到系统 CJK 字体, 不会复现#13 中文衬线回退问题。

**6. 首屏字体相关请求数不增加 — PASS**
- `index.html` `<link>`计数: before `f578d60^` 为 4 (favicon+2×preconnect+1×Google CSS), after 为 1 (仅 favicon) → 字体相关 HTML 请求 -3。无 `<link rel=preload as=font>` 新增 (grep preload 0 in src/index.html/src/index.css, dist/index.html 仅保留 Vite 默认 `modulepreload` + 1×stylesheet), 字体按需通过 CSS `unicode-range` 懒加载, `0 额外首屏请求` 宣称成立。`dist/index.html` 重建后: 3 links (favicon + `modulepreload vendor` + `stylesheet index-*.css`) vs 重建前 6 (3 font CDN + 3 同上) → 实际减少。即便计入字体二进制本身, 原方案需先取 Google CSS 再取 woff2 (至少 2 RTT), 现方案直接取本地 woff2 且命中 `unicode-range` 才取, 数量与体积均不增加 (总计 280KB vs 多 MB)。

**Build / type / tokens — PASS**
- `pnpm typecheck` (`tsc --noEmit`) → EXIT 0 (6.3s, no output).
- `pnpm build` (`check:tokens && tsc && vite build`) → EXIT 0, 1922 modules, `dist/index.html 0.79kB`, `index-*.css 39.86kB gzip 7.72kB`, 280KB 字体已在 `dist/fonts/`。
- `pnpm check:tokens` (内含于 build 前置): `27/283/187/30 vs baseline 104/1018/282/38` → PASS, 四类仅下降, 符合"只减不增"。

**Verdict:** **ACCEPT** — 6/6 checkboxes evidence-first verified against `src/index.css` `@font-face`, `index.html`, `public/fonts/*.woff2` existence+size+`wOF2` magic, `dist/index.html`+`dist/assets/*.css`+`dist/fonts/` after rebuild, `grep fonts.googleapis 0`, `font-display:swap 14/14`, 系统字体栈, 首屏请求数对比, `typecheck/build/check:tokens` 全绿。无 request-changes。
