---
target: landing page (src/pages/Landing.tsx)
total_score: 35
p0_count: 0
p1_count: 2
timestamp: 2026-09-24T15-06-08Z
slug: src-pages-landing-tsx
---
Method: ⚠️ DEGRADED single-context (harness policy — no sub-agent tool permitted). Assessment A (design review) + Assessment B (detect.mjs clean, 0 findings; agent-browser evidence: 10 screenshots light theme zh, demo/contact modal verified, video assets exist) run inline.

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Hero demo dramatizes real state machines; anchor nav has no scrollspy |
| 2 | Match System / Real World | 4 | curl, GPU·s, model names, real flows — native domain language |
| 3 | User Control and Freedom | 4 | Demo pause/replay/copy, dismissible announcement, FAQ accordion, modal Esc/backdrop |
| 4 | Consistency and Standards | 2 | Geist referenced ×8 but never loaded; landing-keep-dark is violet not dark; eyebrow pill grammar loose; raw-hex macOS dots bypass tokens |
| 5 | Error Prevention | 4 | Nothing breakable; copy feedback confirmed |
| 6 | Recognition Rather Than Recall | 4 | All pricing + claims on page, no hidden tiers |
| 7 | Flexibility and Efficiency | 3 | Anchors + dual CTA paths; copy button copies different string than displayed |
| 8 | Aesthetic and Minimalist Design | 3 | Strong POV but 6 identical section cadences + 4x repeated facts |
| 9 | Error Recovery | 4 | Little to fail; video preload=none, modals accessible |
| 10 | Help and Documentation | 4 | FAQ + openapi.yaml + WeChat contact + demo video |
| **Total** | | **35/40** | **Excellent with specific gaps** |

## Anti-Patterns Verdict

**LLM assessment**: Not AI slop. Real POV — paper-white + hairline blueprint grid + single indigo signal + mono machine-labels = the console's own language extended to brand. Hero copy is mechanism-level, not adjective-level. Detector confirms: 0 findings on Landing.tsx.

**Borderline**: eyebrow pill on all 6 sections (survives as named mono-label system but amplifies cadence sameness); border-l-2 indigo on compare column (banned side-stripe pattern, judged deliberate — it IS the 分界线).

## 文字表达 (Copy)

**Works**: 「你的模型，一行 curl 即 API。」mechanism-level hero; declarative section titles that read as conclusions (「上传即接口，不止是部署。」「花之前，先看到价格。」); differentiator 「你的权重是你的 / no lock-in」 placed second; unusually honest billing disclosure (cold-start + idle billed, 10 GPU·s minimum); FAQ covers real objections; zh/en parity both idiomatic.

**Issues**: 「闲时」jargon ambiguous on first read (idle→0 vs off-peak); 4× repeated facts (¥300/月， 闲时¥0); copy button delivers different curl than displayed (no host, unrunnable); 「每一行都能在控制台里验证」 claims verifiability without affordance; eyebrow pill grammar inconsistent (「faq」 lowercase, mixed category/audience/compat labels); 「按团队隔离」 vague to non-infra readers.

## 视觉表达 (Visual)

**Works**: distinctive non-slop aesthetic (hairline blueprint, not cream/gradient); tight hero clamp typography with indigo only on line 2; numbered features where order carries info; indigo divider literally draws the 分界线; disciplined motion vocabulary with reduced-motion fallbacks; demo card replays real state machines.

**Issues**: Geist never loaded → all display type falls to Public Sans/system CJK — zh hero (most important text) renders in generic PingFang/YaHei, and DESIGN.md serif-on-title rule is forked undocumentedly; landing-keep-dark class lies (renders #4338CA violet not dark; CTA indigo-on-violet low contrast); 6 identical section cadences with dead bands between; raw-hex macOS dots (#ff5f56/#ffbd2e/#27ca3f) bypass token guards; feature 03 bold vs others normal may read as inconsistency.

## 功能表达 (Functional)

**Works**: hero demo card = real state machines + real badge vocabulary cycling deploy→train→eval with controls — proof not imagery; dual conversion tracks (self-serve register vs WeChat project) correctly separated + auth-aware; verifiability woven (openapi.yaml ×2, video modal per-lang, curl box); pricing completeness (tiers + unit table + invoice path + granularity disclosure); full a11y (aria labels, focus rings, sr-only live, focus trap in modal).

**Issues**: demo payoff block small (h-76px, text-xs) and holds only 2.4s — strongest proof flashes briefly; 「复制地址」 copies template not endpoint; no way to see actual console UI beyond the slice; FAQ answers don't deep-link to verifying surfaces (14 families list, sample eval report); ticker repeats marketing phrases (decorative, low info).

## Priority Issues

- **[P1] Geist never loaded — display typography is fictional.** 8 `fontFamily: 'Geist, …'` call sites all fall back silently; zh hero renders in system sans. Fix: load Geist (self-host subset like Public Sans) or commit to a face that exists — serif zh titles per DESIGN.md, or own Public Sans. → /impeccable typeset
- **[P1] landing-keep-dark renders violet, not dark.** Class + comment promise dark brand island; `bg-enterprise-strong` = #4338CA. Two giant violet slabs dominate; committed CTA is indigo-on-violet (weak contrast). Fix: rename honest or use real dark surface (#000/#111113) so islands match intent. → /impeccable colorize or one-line token fix
- **[P2] Section cadence monotone ×6.** Every section: pill → centered title → sub → border-y hairline block, with ~200px dead bands. Give pricing/compare/FAQ differentiated compositions or vary rhythm. → /impeccable layout
- **[P2] Copy-button honesty gap.** Hero copy delivers `curl … Bearer sk-***` template while CTA shows a different curl; neither runs (no host). Show the real endpoint shape in demo result + copy that string. → /impeccable clarify
- **[P3] 「闲时」jargon + repeated facts.** Replace 闲时 with explicit 缩容到零 ¥0 phrasing once; trim 4th repetition of ¥300/月. → /impeccable clarify

## Persona Red Flags

**ML engineer (Alex)**: lands well — real vocabulary, spec link, honest billing. Red flag: copy endpoint gives unrunnable template; no direct link from claims to verifying artifact.

**Delivery-studio owner (project buyer)**: dedicated section + WeChat CTA + invoice — good. Red flag: 微信咨询 button inside violet card is lowest-contrast CTA on page; no case/reference evidence.

**Compliance-minded ops admin**: 数据不出域 + ICP/公安备案 + org isolation — addressed. Red flag: 「按团队隔离」/「数据不出你的域」 assert without explaining mechanism (no link to docs).
