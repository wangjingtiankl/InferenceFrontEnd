# 13 — 入口页与认证页的中文排版地基

**What to build:** 修复中文排版的地基问题——字体字重完整、中文不再被合成加粗、同一页不再出现两种中文衬线、标题尺度统一。

**Why this matters:** 字体加载只申请了衬线体的 600 / 700 两个字重，中文正文与中等字重被迫**合成加粗**；body 字体栈里声明的中文字体从未被加载，等于声明了一个不存在的字体；Landing 有 13 处直接用字体族名的任意值类，中文回退到系统衬线——**同一页出现两种中文衬线**。另外标题存在 3 种 H1 尺度，路由切换时标题会跳动。

**Blocked by:** 02（语义 token，字号档位）

**Status:** done

- [x] 补齐正文所需字重（400 / 500），中文不再被合成加粗
- [x] 加载 body 字体栈中已声明但缺失的中文字体
- [x] 页面里直接用字体族名的任意值类全部改为语义字体类
- [x] 标题尺度统一到 02 定义的字号档位，路由切换时标题不再跳动
- [x] 入口页与登录注册页的中英混排有明确规则并落地（UI 文案以中文为主，技术标识符保留英文）
- [x] **保留**登录页的大小写锁定检测、密码可见性切换、错误时聚焦、`aria-invalid` / `aria-describedby` 关联、以及可访问的"忘记密码"对话框
- [x] 守卫脚本四类计数相比基线只减不增

> Reviewer Review13Typography — 2026-08-29 — Verdict: **ACCEPT**
> Evidence: index.html `Noto Sans SC 400;500` + `Noto Serif SC 400;500;600;700`; tailwind.config.js sans added `Noto Sans SC`; src/index.css body stack already aligned; `grep font-\[ => 0` (was 13 in Landing); `font-serif text-h1/h2/h3` unified (h1 `clamp(1.75rem,4vw,2.25rem)` = 02 token); Landing H1 中文主标题+英文 secondary, Login/Register 注释中英混排规则并落地(登录·Sign in/邮箱·Email/密码·Password/ caps 双语等, identifiers English preserved); capsLock/onKeyDown+onKeyUp, showPw toggle `aria-pressed`/`aria-label`, errorRef focus+role=alert, `aria-invalid`/`aria-describedby` associations, dialog `role=dialog aria-modal aria-labelledby Escape backdrop` preserved; `pnpm typecheck PASS`, `pnpm build PASS`, `pnpm check:tokens PASS 54/505/204/32 vs baseline 104/1018/282/38` only decrease.
