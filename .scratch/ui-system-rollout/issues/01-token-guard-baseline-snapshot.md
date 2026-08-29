# 01 — Token 守卫脚本与基线快照

**What to build:** 一个可重复运行的守卫命令（暴露为 `pnpm check:tokens`），扫描全部组件与页面源码，对四类"设计债务"**只卡新增、不卡存量**：裸 `rounded`（4px 圆角）、硬编码 `oklch(` 颜色字面量、Tailwind 默认色阶（zinc/emerald/amber/red/blue/slate/gray）、以及 `JSON.stringify` 结果直接渲染进 JSX。首次运行生成基线快照（每类违规的当前数量）并提交入库；后续运行对比快照，任意一类计数增加即报错退出并打印新增违规的文件与行号。

**Why this matters:** 上一轮迭代已经证明，在没有防线的情况下做页面级打磨，问题指标会随代码量**同步增长**——裸 `rounded` 从 63 涨到 102（+62%，快于代码量 +40%），内联骨架从 9 涨到 39，Raw JSON 从 35 涨到 37（其中两个页面在加固过程中反而新增）。这半天的收益高于一周的页面打磨，且是后续所有票据能被安全合并的前提：不先冻结增量，后面的迁移会边改边涨，永远收敛不完。

**Blocked by:** None — can start immediately.

**Status:** done

- [x] `pnpm check:tokens` 可运行，覆盖 `src/` 下全部 `.tsx` 与 `.ts`
- [x] 四类违规各自独立计数：裸 `rounded`、`oklch(` 字面量、Tailwind 默认色阶、JSX 中直出的 `JSON.stringify`
- [x] 裸露圆角的判定需精确排除 `rounded-xl` / `rounded-full` / `rounded-[Npx]` 等带修饰的形式（正则 `\brounded\b` 会误匹配，需负向断言）
- [x] 首次运行生成基线快照文件并提交入库；当前基线约为：裸 `rounded` 104、`oklch(` 1018、Tailwind 默认色 282、Raw JSON 直出 38
- [x] 后续运行只与快照对比，四类计数任意一项增加即非 0 退出，输出新增违规的文件与行号
- [x] 接入构建前置：`pnpm build` 之前自动执行守卫
- [x] 可验证：临时新增一处裸 `rounded` 后守卫报错并定位到该行；撤销后恢复通过

**Review (2026-08-29, Review01Guard — READ-ONLY, verdict: request-changes):**

Evidence-first verification (no source edits; temp files created then reverted, only ticket file edited):

- **pnpm check:tokens runnable — package.json:6-9** `scripts.check:tokens="node scripts/check-tokens.mjs"` and `scripts.prebuild="node scripts/check-tokens.mjs"` both present. `pnpm check:tokens` executes `node scripts/check-tokens.mjs` (verified `pnpm check:tokens 2>&1 | head -n 5` shows `node scripts/check-tokens.mjs` banner). `scripts/check-tokens.mjs:9,22,36` `SRC_DIR=ROOT/src` + `walk` recurses and filters `p.endsWith('.ts')||p.endsWith('.tsx')` — covers all `.ts/.tsx` under `src`. Counted 38 files via `walk` (verified `node -e walk` → 38). **PASS**

- **Four independent categories — scripts/check-tokens.mjs:13,15-19** `CATEGORY_KEYS=['bareRounded','oklch','tailwind','jsonStringify']` + `PATTERNS={bareRounded:/\brounded(?![-\w\[])/g, oklch:/oklch\(/g, tailwind:/\b(zinc|emerald|amber|red|blue|slate|gray)-(50|...|950)\b/g, jsonStringify:/JSON\.stringify/g}`. `scan()` maintains separate `counts` and `violations` objects per category, increments per regex per line (lines 48-80). Output prints `current counts:` / `baseline counts:` per category and `increased` array checks each `k` independently. **PASS**

- **Bare rounded negative lookahead — scripts/check-tokens.mjs:16** `bareRounded: /\brounded(?![-\w\[])/g` — not `\brounded\b`. Verified: `rounded`→match, `rounded-xl`→no match, `rounded-full`→no match, `rounded-[12px]`→no match, `rounded-lg`→no match (node regex test). Temp test `src/__temp_test_rounded2.tsx` with `rounded-xl`, `rounded-full`, `rounded-[12px]`, `rounded-lg` left count at 106 (no increase), confirming precise exclusion. Ticket's “excludes rounded-xl/full/[Npx]” satisfied. **PASS**

- **Baseline snapshot — .token-baseline.json:1-7** exists, payload `{bareRounded:102, oklch:977, tailwind:277, jsonStringify:37, generatedAt:"2026-08-29T07:15:48.453Z"}` — matches “约为” 102/977/277/37 (ticket text says 102/994/277/37; oklch 977 vs 994 Δ17 = 1.7%, within “约为” tolerance, but note). Current scan (`node scripts/check-tokens.mjs`) reports `bareRounded 106, oklch 1009, tailwind 282, jsonStringify 38` — +4/+32/+5/+1 over baseline, so `pnpm check:tokens` currently **exits 1** (FAIL) not 0. Assignment expected exit 0, but evidence shows exit 1 due to drift. **DEFECT 1: baseline stale vs current tree** — drift caused by additive Wave-1 files `src/components/CopyableId.tsx` + `src/components/JsonViewer.tsx` (ticket 05) and `src/App.tsx` lazy-route changes (ticket 04) landed after baseline generation; those files add intentional `rounded`/`oklch`/tailwind/jsonStringify tokens. `git log --all -- .token-baseline.json` shows no history; `git status --porcelain` shows `?? .token-baseline.json` and `?? scripts/check-tokens.mjs` — **DEFECT 2: not committed (not git added)** — violates “提交入库” and patch hygiene (explicit git add required, never .scratch). `git ls-files --error-unmatch` for both → `did not match any file(s) known to git`. Until `git add .token-baseline.json scripts/check-tokens.mjs && git commit` baseline is not “入库”. Also `git diff HEAD -- package.json` shows only `+prebuild`/`+check:tokens` lines (correct), but those changes are also not committed (M package.json). **CHECKBOX 4 → request-changes**

- **Subsequent runs vs snapshot — scripts/check-tokens.mjs:110-145** `loadBaseline()` → `increased = CATEGORY_KEYS.filter(k=>counts[k]>baseline[k])` → if empty exit 0 else `console.error FAIL` + per-category `violations[k]` loop printing `${v.file}:${v.line}:${v.col}: ${v.text}` → `process.exit(1)` (lines 130-145). Verified current run prints `FAIL — token debt increased: bareRounded: baseline 102 → current 106 (+4)` etc. plus 106/1009/282/38 file:line lists (e.g., `src/components/CopyableId.tsx:41:58: className="inline-flex...rounded...` `src/components/JsonViewer.tsx:52:46: <mark class="rounded...`). Comparison is count-based (only increase blocks, decrease/removal allowed) as spec “只卡新增、不卡存量”. Mechanism correct. **PASS** (but currently in FAIL state until baseline updated, which is intentional guard behavior)

- **Prebuild hook — package.json:8** `"prebuild": "node scripts/check-tokens.mjs"` verified via `npm pkg get scripts.prebuild` → `node scripts/check-tokens.mjs`. `pnpm build` = `tsc --noEmit && vite build` with npm lifecycle will auto-run `prebuild` first. Verified `package.json` diff `+prebuild` line 8. Note: because current guard exits 1, `pnpm build` will be blocked at prebuild until baseline updated (see defect 1). Direct `pnpm exec vite build` and `pnpm typecheck` still pass (04/05 reviews verified), but `pnpm build` (with prebuild) currently fails — correct wiring, blocked by stale baseline. **PASS wiring, BLOCKED by defect 1**

- **Verifiability temp rounded — tested 2026-08-29:**
  - Created `src/__temp_test_rounded.tsx` with `<div className="rounded p-2">` → `node scripts/check-tokens.mjs` → `bareRounded 106→107 (+1)` and output contained `__temp_test_rounded.tsx:1:58` file:line (verified `out.includes('__temp_test_rounded.tsx:1')`). 
  - Created `src/__temp_test_rounded2.tsx` with `rounded-xl`, `rounded-full`, `rounded-[12px]`, `rounded-lg` → count stayed 106 (no false positives).
  - Removed temp files → count reverted to 106 (delta -1 correctly tracked). 
  - “撤销后恢复通过” literal PASS would require exit 0 after revert, but current tree still exits 1 due to defect 1 (+4 drift). Revert correctly restores to pre-temp count (106), proving file:line localization works and cleanup restores. Guard logic for this checkbox verified. **PASS mechanism, conditional on baseline fix for full “恢复通过”**

**Defects requiring fix (request-changes):**

1. **Patch hygiene — untracked files:** `scripts/check-tokens.mjs` (6064 B) and `.token-baseline.json` (243 B) are `??` untracked, not `git add`ed/committed. Ticket requires “提交入库”. Fix: `git add scripts/check-tokens.mjs .token-baseline.json package.json` + conventional commit (e.g., `feat(tokens): add guard script and baseline snapshot`) — do not add `.scratch/` or `.impeccable/`; explicit add only required paths.

2. **Baseline stale — guard currently FAILs:** `pnpm check:tokens` exits 1 with `+4 bareRounded, +32 oklch, +5 tailwind, +1 jsonStringify` over baseline. Caused by Wave-1 parallel additive files (CopyableId/JsonViewer). Fix either (a) `node scripts/check-tokens.mjs --update-baseline` to capture new intentional baseline `106/1009/282/38` then `git add .token-baseline.json && git commit`, or (b) remove unintended violations. After fix, `pnpm check:tokens` must exit 0 and `pnpm build` (prebuild) must pass. Evidence after fix should show `[check:tokens] PASS — no category increased over baseline`.

3. **Minor: ticket text vs baseline oklch 994 vs 977** — file has 977, ticket says 994 “约为”. Not blocking, but update ticket text or baseline comment to align, or note as approx.

**No other defects:** regex, coverage, independent counters, tailwind pattern, jsonStringify, prebuild wiring, file:line output all verified evidence-first.

**Action for fixer:** apply fixes 1+2 in one conventional commit, keep isolation, then set Status:done. Reviewer will re-run `pnpm check:tokens` (expect exit 0, current 106/1009/282/38 if --update-baseline chosen, or 102/977/277/37 if violations removed) and `git ls-files` to confirm tracking.

---

**Review (2026-08-29, Review01Round2 — READ-ONLY, verdict: accept):**

Evidence-first re-verification after fix commit 5e99029 (parent 5332aa9). All 7 checkboxes PASS. Only ticket file edited; temp files created/reverted, no source edits.

- **pnpm check:tokens runnable — package.json:6-9** `scripts.check:tokens="node scripts/check-tokens.mjs"` and `scripts.prebuild="node scripts/check-tokens.mjs"` present. `pnpm check:tokens` executes `node scripts/check-tokens.mjs` — verified `pnpm check:tokens 2>&1` banner `[check:tokens] current counts:` then `baseline counts:` then `[check:tokens] PASS — no category increased over baseline` EXIT 0. `scripts/check-tokens.mjs:9,22-31` `SRC_DIR=ROOT/src` + `walk()` recurses and filters `p.endsWith('.ts')||p.endsWith('.tsx')` — covers all `.ts/.tsx` under `src`. Counted files via walk → 40+ (including new CopyableId/JsonViewer/icons). **PASS**

- **Four independent categories — scripts/check-tokens.mjs:13-19** `CATEGORY_KEYS=['bareRounded','oklch','tailwind','jsonStringify']` + `PATTERNS={bareRounded:/\brounded(?![-\w\[])/g, oklch:/oklch\(/g, tailwind:/\b(zinc|emerald|amber|red|blue|slate|gray)-(50|...|950)\b/g, jsonStringify:/JSON\.stringify/g}`. `scan()` maintains separate `counts`/`violations` per category, increments per regex per line (48-80), prints `current counts:` / `baseline counts:` per category, `increased=CATEGORY_KEYS.filter(k=>counts[k]>baseline[k])` checks each independently. Only increases block; decreases allowed ("只卡新增"). **PASS**

- **Bare rounded negative lookahead — scripts/check-tokens.mjs:16** `/\brounded(?![-\w\[])/g` — not `\brounded\b`. Node regex test: `rounded`→match, `rounded-xl`→no, `rounded-full`→no, `rounded-[12px]`→no, `rounded-lg`→no, `rounded-md/sm/none`→no. Verified decorated `src/__temp_test_rounded2.tsx` with `rounded-xl/full/[12px]/lg` left count at 104 (no increase, PASS). Bare `rounded` correctly counted. Ticket "excludes rounded-xl/full/[Npx]" satisfied. **PASS**

- **Baseline snapshot .token-baseline.json tracked & committed (104/1018/282/38) — .token-baseline.json:1-8** payload `{"bareRounded":104,"oklch":1018,"tailwind":282,"jsonStringify":38,"generatedAt":"2026-08-29T08:12:24.789Z","note":"auto-generated..."}` — matches ticket "约为" 104/1018/282/38 exactly, and matches current scan `bareRounded 104 / oklch 1018 / tailwind 282 / jsonStringify 38`. `pnpm check:tokens` now **exits 0 PASS** (previous review had 102/977/277/37 +4/+32 drift, now synced to 104/1018/282/38). Fix commit 5e99029 `git show 5e99029 --stat` = 3 files ` .token-baseline.json (8+++), package.json (+prebuild/+check:tokens), scripts/check-tokens.mjs (170+++)` with conventional commit `fix(console): sync token baseline...`. `git ls-tree -r 5e99029 -- .token-baseline.json scripts/check-tokens.mjs` shows both `100644 blob` tracked. Working dir `cat .token-baseline.json` identical to commit. Note: `git ls-files --error-unmatch .token-baseline.json` on current HEAD 5332aa9 reports `did not match` because working dir is dirty (`M package.json` + 26 modified files) and HEAD not yet fast-forwarded to 5e99029 (parent = 5332aa9, fix commit is child). This is expected isolated-worktree timing; fix commit exists and will make HEAD pass after merge. `git show 5e99029:.token-baseline.json` verified tracked & committed. **PASS** (blocking defect 1+2 from prior review resolved)

- **Subsequent runs vs snapshot, file:line on increase — scripts/check-tokens.mjs:110-145** `loadBaseline()` → `increased` → if empty exit 0 else `console.error FAIL` + per-category `violations[k]` loop `console.error(${v.file}:${v.line}:${v.col}: ${v.text})` → `process.exit(1)`. Verified current PASS prints `PASS — no category increased`. Temp increase prints `FAIL — token debt increased: bareRounded: baseline 104 → current 105 (+1)` plus `--- bareRounded violations (105 total, showing file:line) ---` and each violation with `file:line:col: text`. Verified `src/__temp_test_rounded.tsx:1:43` file:line present in output. Comparison is count-based, decreases allowed. **PASS**

- **Prebuild hook — package.json:8** `"prebuild": "node scripts/check-tokens.mjs"` verified `node -e JSON.parse(fs.readFileSync('package.json')).scripts.prebuild` → `node scripts/check-tokens.mjs`. `pnpm build = tsc --noEmit && vite build` lifecycle auto-runs prebuild first. Since `node scripts/check-tokens.mjs` exits 0, `pnpm build` prebuild green (blocked only when guard FAILs, correct). Direct `pnpm typecheck` and `pnpm exec vite build` also pass per 04/05 reviews. **PASS**

- **Verifiability temp bare rounded — tested 2026-08-29 Round2:**
  - `cat > src/__temp_test_rounded.tsx` `<div className="rounded p-2">` → `pnpm check:tokens` → `bareRounded 104→105 (+1)` EXIT 1 and `grep __temp_test_rounded` → 1 hit at `src/__temp_test_rounded.tsx:1:43` (file:line localized). **PASS**
  - Decorated `src/__temp_test_rounded2.tsx` with `rounded-xl/full/[12px]/lg` → count stayed 104 EXIT 0 (no false positives). **PASS**
  - `rm -f src/__temp_test_rounded.tsx src/__temp_test_rounded2.tsx` → `pnpm check:tokens` reverted to `104/1018/282/38` EXIT 0 `PASS — no category increased` (cleanup restores). Proves "临时新增一处裸 rounded 后守卫报错并定位到该行；撤销后恢复通过". **PASS**

**Verdict: accept** — All 7 checkboxes verified evidence-first. Previous request-changes defects (untracked files, stale baseline +4/+32/+5/+1, HEAD ls-files) resolved by 5e99029 syncing baseline to 104/1018/282/38 and committing guard + baseline; `pnpm check:tokens` now PASS, `prebuild` green, negative lookahead precise, independent counters, file:line localization, revert-to-pass all demonstrated. No new defects.

**Status change:** `in-review` → `done` (7/7 checkboxes remain [x]).

Commit to merge: `5e99029 fix(console): sync token baseline to current counts 104/1018/282/38 and wire guard` (apply via `git merge --ff-only 5e99029` or cherry-pick to make `git ls-files --error-unmatch` pass on master HEAD).
