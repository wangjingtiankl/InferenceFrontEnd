---
last-verified: 2026-09-27
verified-against: ed79b8305c77579cf13bcfd2ac72126aaaae6f0f
agent-audience: context
---

# Product

## Register

product

## Platform

web

## Users

**Primary — mixed, shared console.** The console is used by three personas in one surface, not three products. No hierarchy; every org sees the same 17-route console:

- **ML / platform engineers** — model upload/versioning, detection (14 families), sizing & deploy planning, autoscaled deployments with 9-state lifecycle (`creating → provisioning → loading → ready → idle → scaling_down → scaled_to_zero → cold_starting → failed`), gateway inference.
- **Researchers / fine-tuners** — datasets (`jsonl|csv|parquet|hf_dataset`), training jobs (10-state `queued → provisioning → initializing → running → checkpointing → finalizing → completed` + `cancelling/cancelled/failed`), quantization (`awq|gptq|gguf|bitsandbytes_4bit|fp8`), derived versions (`lineageType: upload|fine_tune|quantize`).
- **Ops / org admins** — org switcher (`ACTIVE_ORG_KEY` in localStorage, `?orgId=` on every org-scoped call), API keys (`sk-*` Bearer for `/v1/*`), billing rollups (hourly, `metering.queryUsage`), observability, health probes.

**Secondary — public visitor on `/`.** The landing is the gateway to the product, not a standalone marketing site. Visitor context: evaluates whether the lifecycle promise is real — sees command-code proof (curl → SSE → billing) before signing up. Converts `Landing → /register → /login → Dashboard`.

Hybrid note: architecture confirms `product` register with a brand-grade landing. Primary surface is the app console; landing is one lazy route among 21, but crafted to enterprise-black/terminal fidelity and carries its own design language.

## Product Purpose

**Togence console — own the full LLM lifecycle in one place.** Backend is SaasKit control-plane (`F:/InferenceAndTrain`, 17 modules, HttpOnly cookie auth + org-scoped `WHERE org_id=$1` isolation, 27-proxy-prefix Vite→`:3000` same-origin). Frontend is read-heavy, org-isolated, SSE-streaming (dual auth: `apiFetch` cookie vs `gatewayFetch` Bearer `sk-*`).

Job to be done: take a local weight folder to a billed, autoscaled, OpenAI-compatible endpoint — and back through fine-tune/quantize — without glue code, manual S3, or GPU guesswork. Upload is content-addressed (`uploadBlob` — Worker sha256 → init-upload → PUT presigned (multipart ≥128 MiB, resumable) → complete → `POST /models/:id/versions`); sizing is automatic (`DetectionResult + GET /gpu/catalog → POST /sizing/plan → cost preview`); inference is cold-start-aware SSE (`readSSE` AsyncGenerator with `503 cold_start + Retry-After:5s` and `429 token_rate_limited`); training is poll-driven (`DEPLOYMENT_POLL_MS=3000`, `TRAINING_POLL_MS=5000` via TanStack Query `refetchInterval`).

**Success = model live in <2 min, endpoint returns tokens.** `POST /deployments` → poll `provisioning→ready` (BlobCache 1.1s hit path) → `gatewayFetch('/v1/chat/completions', key, {model: deployment.name, stream:true})` → streamed deltas in Playground. Everything else (datasets, jobs, billing rollups) is the return path that produces a new `ModelVersion` (`outputVersionId`) re-deployable at 1.1s.

## Positioning

**The control-plane that makes weights into versioned, costed, routable endpoints — and endpoints back into versions — with no config guesswork.**

Single claim every screen reinforces: *from sha256 to stream to statement* in one org-scoped console. Detection is 5-level fallback (14 families, confidence `high|medium|low|very_low`, `compatibleRuntimes` priority-ordered, `minVramMb`), sizing is derived not guessed (`DeploymentPlan {gpuType,gpuCount,tp,pp,vramBreakdown,costPreview}`), gateway is protocol-agnostic (OpenAI + Anthropic via `ProtocolTranslator`), billing is metered (`gpuSeconds = gpuCount*seconds`, hourly rollups, `pricePerSecondCny` on `pricing`).

## Brand Personality

Extracted from committed tokens — no interview claim, only what ships:

- **Precise · restrained · engineered.** Pure white paper (`--background oklch(1 0 0)`), ink neutrals (`--ink` / `--foreground oklch(0.17 0.005 250)`), hairline grids (`--border-blueprint oklch(0.86 0.005 250)`), monospace as system label (`JetBrains Mono`), serif only for titles (`Source Serif 4 + Noto Serif SC`). Enterprise black (`#000` / `#111113` / `#11112b`) on landing with indigo (`#4F46E5` solid fills, `#6366F1` signal hue) as the single saturated signal — not a palette, a status layer.
- **Blueprint / terminal confidence.** Vitreous command-code blocks, corner markers, marquee rhythm bands (`landing-rhythm`), scan-dot, data-bar, `grid-reveal`/`stamp` keyframes — language borrowed from chip bring-up and observability, not marketing ornament.
- **Quiet until state matters.** Restraint is the default (tinted neutrals, `shadow-hairline` on floating surfaces only, `rounded-card 16px`/`row 12px`/`control 8px`); saturation is reserved for state: `stateBadge()` / `badge.tsx` sole owner of terminal colors, `Retry-After:5s` on `503 cold_start` (see frontend-contract §4.3), surfaces honest load knobs.

Voice: terse, monospace-annotated, envelope-peeled. Errors show `code:message` (`domain.CODE`, e.g. `model-registry.MODEL_NOT_FOUND`, `api-gateway.TOKEN_RATE_LIMITED`) + Retry, not euphemisms. `JsonViewer`/`CopyableId` + `unwrap` helpers instead of `JSON.stringify` in JSX — legibility over cleverness.

## Anti-references

Extracted from guards and bans already enforced in repo:

- **Generic SaaS template** — hero-metric blocks (`big number · small label · gradient accent`), identical `icon+heading+text` card grids, purple gradients, cream/sand body (`oklch L 0.84-0.97, C<0.06, hue 40-100`). Guarded: `check:tokens` baseline (`.token-baseline.json`), `No Tailwind default colors` (`zinc-*/emerald-*/amber-*/red-*/blue-*/slate-*/gray-*` forbidden; state via `stateBadge()` only), `No hard-coded oklch()` outside `src/index.css`.
- **2023-era eyebrow scaffolding** — `tiny uppercase tracked kicker above every section` (`01 · About / 02 · Process`) and numbered section markers as reflex. Used only where order carries information (Landing's numbered strip is a real lifecycle sequence: `01 模型丢进来就能认 → 07 只为回答付费`); otherwise absent.
- **Glassmorphism, side-stripe accents, gradient text** — декоративный `border-left >1px`, `background-clip:text` with gradient, blur/glass cards. Replaced by full borders, background tints, leading numbers/icons, or nothing.
- **Bare `rounded` (4px) and hard-coded `oklch(`** — design debt gates: `bareRounded` / `oklch` guards, prebuild fails if debt increases.
- **Speculative chrome** — no speculative features, no flexibility not requested, no error handling for impossible scenarios (per `AGENTS.md` simplicity). `cn()` is `filter(Boolean).join(' ')` — no `clsx`/`tw-merge`.

## Design Principles

Derived from the lifecycle, not visual rules:

1. **Show the state machine.** 9-state deployments and 10-state training are the interface, not metadata. Poll every `3s`/`5s` until `pollWhile` reports terminal, disable transitions that would `409 INVALID_STATE_TRANSITION`, surface `Retry-After` and `cold_start` as first-class UI — never a silent spinner.
2. **Derive, don't guess.** Detection → sizing → plan is automatic (`5-level fallback`, `auto` sizing, cost preview). Manual override is allowed but must pass `validate-override` first (`422 INSUFFICIENT_VRAM` with hint). The console earns trust by refusing to be wrong quietly.
3. **Content is addressable, history is lineage.** Uploads dedup on `sha256` (`blobs/{sha256}`), versions are immutable, lineage (`upload|fine_tune|quantize`) is durable, `outputVersionId` links training to registry. Re-deploy hits BlobCache in `1.1s` — cache isn't an optimization, it's the proof of provenance.
4. **Two auth surfaces, never mixed.** Control-plane (`credentials:"include"` cookie) and gateway (`Authorization: Bearer sk-*`, `credentials:"omit"`) are visually and semantically distinct — Playground makes `model = deployment.name` (not id) explicit, and failures branch (`ApiError {code,message,status,retryAfter}` vs `GatewayApiError {error:{type,code,retry_after}}`) with matched UI (redirect to login vs re-issue key / backoff).
5. **Cost is a design token.** `pricePerSecondCny`, `costPreview` preview in sizing, hourly billing rollups, `GET /billing/*/usage?startDate=&endDate=` — pricing is rendered beside GPU choice, not in a separate billing ghetto. The cheapest valid plan is the default.

## Accessibility & Inclusion

Keep current level — **WCAG AA, no new scope.**

Committed and guarded:

- Contrast: body text ≥4.5:1, large ≥3:1, placeholder ≥4.5:1; OKLCH ramps (`--ink` vs `--surface`) verified, not muted-gray on tinted near-white. Muted still meets AA (`--ink-muted` / `--ink-subtle` with darker shade of background hue on colored cards).
- Keyboard: global `*:focus-visible 2px solid var(--ring)` with offset; `CommandPalette`, `Layout` rail/drawer, and all `IconButton`/`Input` primitives are focus-ringed.
- Motion: 17-tier motion system (`--motion-duration-fast/base/slow`, `--motion-ease-default/enter/exit`), `prefers-reduced-motion: reduce` collapses every animation to crossfade or `animation:none` (route enter, list stagger, status-in, fade, grid-reveal, marquee, scan, typewriter all have reduce branches).
- Color independence: state never by color alone — `stateBadge` pairs hue with label/icon, `ToastProvider` + per-page `code:message` + Retry show error text.
- Typography: body capped `65–75ch`, `fontSize` scale `h1 clamp(1.875rem,4vw,2.5rem)→aux 0.8125rem`, `text-wrap: balance` on `h1–h3`, `pretty` on prose; no paired similar sans-serifs (Source Serif + Public Sans only).
- Targets: `z-index` scale (dropdown→sticky→modal-backdrop→modal→toast→tooltip), no arbitrary `999`; layouts honor `overflow` stacking (dropdowns use `position:fixed`/portal, not `absolute` in clipped containers).

Toolchain: no `eslint`/`prettier` in repo; CI gate is `pnpm typecheck && pnpm build && npx vitest run`. Accessibility checks are manual + token-guard (`check:tokens`).
