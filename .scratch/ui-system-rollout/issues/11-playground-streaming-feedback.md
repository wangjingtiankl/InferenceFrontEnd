# 11 — 演练场的流式反馈与图标化交互

**What to build:** 演练场在**保留现有错误处理优势**的基础上，补齐流式输出的过程反馈与图标化交互。

**Why this matters:** 该页的错误处理是全项目最好的——冷启动倒计时、429 Retry-After 倒计时、撤销清空、`code: message` 双行错误、`aria-invalid` + 错误时自动聚焦，这些必须原样保留。缺的是流式过程反馈：输出过程中没有任何"正在生成"的光标指示，也没有首字节时间（TTFB），用户在冷启动与长回答之间无法判断是卡住还是在路上。密钥可见性切换用的是 emoji。

**Blocked by:** 02（语义 token）、03（图标系统）

**Status:** done

- [x] 流式输出期间有明确的光标 / 进行中指示，结束时正确移除
- [x] 展示可感知的性能指标（首字节时间、总耗时）
- [x] 密钥可见性切换等仅图标操作改为图标按钮 + 无障碍名称
- [x] **保留**冷启动倒计时、429 重试倒计时、撤销清空、`code: message` 双行错误呈现、错误时自动聚焦 —— 逐项回归确认，不得回退
- [x] 长输出区域滚动行为合理（自动跟随与手动上滚的冲突处理）
- [x] 全部动效遵循减弱动效偏好
- [x] 守卫脚本四类计数相比基线只减不增

**Review 2026-08-29 (Review11Playground): ACCEPT — evidence:**

- `pnpm check:tokens` PASS — 54/505/204/32 vs baseline 104/1018/282/38 (all decreased, Playground replaced oklch with text-ink/text-ink-muted/border-line/bg-surface-sunken etc.)
- `pnpm typecheck` PASS (no output) and `pnpm build` PASS (1922 modules, Playground chunk 27.29kB)
- Checkbox 1 — cursor/in-progress: `isStreaming` toggled in `consumeSSE` (set true entry, false exit + finally block), `Loader2 motion-safe:animate-spin` + “Streaming” badge header (L965-968), blinking cursor `motion-safe:animate-pulse w-0.5 bg-white` only when `isStreaming` (L1005-1010), removed on clear/run/finally/abort. Verified.
- Checkbox 2 — TTFB/total: `startTimeRef=performance.now()` at run start (L308), `ttfbMs` on firstChunk (L544-545), `totalMs` at stream end (L589) and non-stream elapsed (L460-462, L445-447). UI: Badge `TTFB x ms · y ms` (L972-974), description, metrics row with `Timer` icon (L1035-1041), `waiting for first byte…` when pending, sr-only live region (L1046-1047). Empty response handled.
- Checkbox 3 — IconButton+a11y: single icon-only action uses `IconButton aria-label={showKey?'Hide API key':'Show API key'}` with `Eye`/`EyeOff aria-hidden` (L702-716), `lucide-react`, no emoji found, type-level AccessibleName enforces label. Verified via grep.
- Checkbox 4 — preserve: cold-start block (L874-896, `coldStartRemaining` countdown + Warming up badge) retained; 429 block (L913-950, `retryCountdown` + Retry after button + BILLING link + 429 badge) retained; undo (handleClear saves ttfb/total, handleUndo restores, 5s timeout, L235-271) retained; `code: message` dual-line `font-mono errCode:` + err string `code: message` with `whitespace-pre-wrap` (L911-912, L488/502/511) retained; `aria-invalid` on deployment (L627) + apiKey (L700) and `setTimeout(...focus,0)` on missing deployment/apiKey (L286/293/518-519) retained. No regression vs diff.
- Checkbox 5 — scroll auto-follow: `handleOutputScroll` distance<80 toggles `autoFollow` (L134-140), effect scrolls `el.scrollTop=el.scrollHeight` only when `autoFollowRef.current` true (L147-154) with instant scroll comment for reduced-motion, “Jump to bottom — resume auto-follow” button shows when `!autoFollow && output.length>300` (L1013-1030), `· paused — scrolled up` indicator (L1043), reset on run/clear (L245-246, L312-313).
- Checkbox 6 — reduced-motion: `motion-safe:animate-spin motion-reduce:animate-none` (Loader2 L967), `motion-safe:animate-pulse motion-reduce:animate-none` (cursor L1007), `motion-reduce:transition-none` on output pre (L1002), Jump button (L1025), events pre (L1065), scroll uses instant `scrollTop=` with comment respecting prefers-reduced-motion (L152-153).
- Checkbox 7 — tokens only decrease: confirmed above, diff replaces all `oklch(...)` with semantic tokens (`text-ink`, `text-destructive`, `border-line`, `bg-surface-sunken`, `text-clay`, `focus-visible:ring-clay`, `shadow-paper` etc.) — guard PASS.

No defects. Verdict: ACCEPT.
