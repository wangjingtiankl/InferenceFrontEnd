---
doc-type: archive
status: point-in-time — pre-Phase-3 governance original
archived-from: PRODUCT.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---


# Product

## Register

product

## Platform

web

## Users

**Primary — mixed, shared console.** The console is used by three personas in one surface, not three products. No hierarchy; every org sees the same 15-route console (the `ROUTE_MANIFEST` entries; the public pages sit outside it):

- **ML / platform engineers** — model hub-import/versioning (ADR-0045: weights enter only as ModelScope links; uploads are LoRA adapters + datasets), detection (14 families), reserved deploy declaration & purchase (ADR-0052 — the buyer declares usage, the platform solves the machine), autoscaled deployments with the deployment state machine (the wire enum is `openapi.yaml`'s `Deployment.state`; the console's roles live in `src/lib/states.ts`), gateway inference.
- **Researchers / fine-tuners** — datasets (`jsonl|csv|parquet|hf_dataset`), training jobs (10-state `queued → provisioning → initializing → running → checkpointing → finalizing → completed` + `cancelling/cancelled/failed`), derived versions (`lineageType: upload|fine_tune`).
- **Ops / org admins** — org switcher (`ACTIVE_ORG_KEY` in localStorage, `?orgId=` on every org-scoped call), API keys (`sk-*` Bearer for `/v1/*`), billing rollups (hourly, `metering.queryUsage`), observability, health probes.

**Secondary — public visitor on `/`.** The landing is the gateway to the product, not a standalone marketing site. Visitor context: evaluates whether the lifecycle promise is real — sees command-code proof (curl → SSE → billing) before signing up. Converts `Landing → /register → /login → Dashboard`.

Hybrid note: architecture confirms `product` register with a brand-grade landing. Primary surface is the app console; landing is one lazy route among 28, but crafted to enterprise-black/terminal fidelity and carries its own design language.

## Product Purpose

**Togence console — own the full LLM lifecycle in one place.** Backend is the SaasKit control-plane (`F:/InferenceAndTrain` — HttpOnly cookie auth, org-scoped `WHERE org_id=$1` isolation), reached over the same-origin Vite proxy; `AGENTS.md` §Architecture & Data Flow owns the prefix list and the dual-auth rule, `frontend-contract.md` owns the wire. The frontend itself is read-heavy, org-isolated and SSE-streaming.

Job to be done: take a ModelScope repo to a billed, autoscaled, OpenAI-compatible endpoint — and back through fine-tune — without glue code, manual S3, or GPU guesswork. Weights import from the hub (`POST /hub-import/models`, ADR-0045); uploads (LoRA adapters, datasets) are content-addressed (`uploadBlob` — Worker sha256 → init-upload → PUT presigned (multipart ≥128 MiB, resumable) → complete → `POST /models/:id/versions` as `fine_tune` under a base version); deploy is reserved-only for the tenant (the buyer declares the workload — LLM versions speed/context/peak concurrency, speech versions RTF/peak concurrency per the second arm, ADR-0084 — the platform solves the machine and quotes — `POST /deployments/reserved/quote` → `POST /deployments/reserved`; the console has no GPU-catalog client, and the reserved path has no sizing step, ADR-0052 — the ModelDetail serverless panel's `POST /sizing/serverless-estimate` is a separate, free, tenant-visible estimate whose create is operator-only); inference is cold-start-aware SSE (`readSSE` AsyncGenerator with `503 cold_start + Retry-After:5s` and `429 TOKEN_RATE_LIMITED`); training is poll-driven (`DEPLOYMENT_POLL_MS=3000`, `TRAINING_POLL_MS=5000` via TanStack Query `refetchInterval`).

**Success = model live in <2 min, endpoint returns tokens.** `POST /deployments/reserved` (the purchase is the bring-up) → poll `provisioning→ready` (BlobCache 1.1s hit path) → `gatewayFetch('/v1/chat/completions', key, {model: deployment.name, stream:true})` → streamed deltas in Playground. Everything else (datasets, jobs, billing rollups) is the return path that produces a new `ModelVersion` (`outputVersionId`) re-deployable at 1.1s.

## Positioning

**The control-plane that makes weights into versioned, costed, routable endpoints — and endpoints back into versions — with no config guesswork.**

Single claim every screen reinforces: *from sha256 to stream to statement* in one org-scoped console. Detection is 5-level fallback (14 families, confidence `high|medium|low|very_low`, `compatibleRuntimes` priority-ordered, `minVramMb`), **deployment is a declaration, not a derivation** (ADR-0052: the buyer declares speed / context / peak concurrency and the platform solves the machine — speech versions take the second arm and declare RTF × peak concurrency with no context axis, ADR-0084 — the reserved path has no sizing step and the console never names a card), gateway is protocol-agnostic (OpenAI + Anthropic via `ProtocolTranslator`), billing is reserved-endpoint-only per ADR-0041 (Track A retired by ADR-0046): a dedicated endpoint is bought by duration, and **a tenant's price is the quote for its own declaration** (`POST /deployments/reserved/quote`) — the published band × duration table is retired, and the internal card-hour table (`gpuSeconds = gpuCount*seconds`, `pricePerSecondCny` on `pricing`) stays the platform's own metering basis, operator-only.

## Business model

Live facts only — decision history lives in the backend repo's ADRs (`F:/InferenceAndTrain/docs/adr`, ADR-0036…0046). Absorbed from the retired `docs/business-model.md` (deleted 2026-10-06; recoverable from git history).

- **ICP ladder A1/A2 → B → C/C′** *(re-cut 2026-10-12 to the backend's five-segment authority — gh #201; `F:/InferenceAndTrain/docs/product.md §market-segments §3` and ADR-0024 amendment 2026-10-12. The old one-line `A→B→C` funnel dropped C′ and left A unsplit, so the landing page was aiming at half the real model.)* **A1** hobbyist / free-tier seeker — **not served**, no free tier. **A2** OPC / prosumer — **served self-serve** from a ¥10 top-up; the spend is COGS, not disposable income, and this is the platform's only real user today, which is why it is the proof-and-calibration layer rather than the funnel. **B** applied AI teams — 3–15-person vertical SaaS, private data 1k–100k rows, the `Dataset→SFT→ModelVersion→Deployment→/v1/*` loop; **the second curve** (NDR and scale; it was labelled *main revenue* here until 2026-10-12), and the segment whose API line a vendor can reprice at will (2026: 智谱 +83% inside one quarter, volume still +400%) — that exposure is what a duration package sells, **not** a lower per-token price. **C** delivery studios reselling into 国央企/金融/政务 (price ceiling, sells the boundary not man-days) and **C′** independent consultants doing the same work alone — lowest CAC in the model. **Channel order = C/C′ → B → A2**; 政企 is reached through C's licence resale, never by bidding directly (qualification wall, not code wall — see ADR-0024).
- **Pricing (ADR-0041 Track B; the catalog per-token track was retired by ADR-0046, the published band table by ADR-0052):** a dedicated endpoint is bought as an all-inclusive **duration** package, and **the price is the quote for the buyer's own declaration** (`POST /deployments/reserved/quote` — LLM arm speed / context / peak concurrency, or speech arm RTF / peak concurrency, in (ADR-0084); four all-inclusive tiers out, always 200). There is no published band × duration table any more: the band is the machine, and a table independent of a declaration would publish our capability table. Card-hour (`gpuSeconds = gpuCount × seconds`, `pricePerSecondCny`) stays the platform's **internal cost basis and operator-only ledger** — **hourly endpoints are not a sellable unit**.
- **Funding path:** prepaid balance = spend cap; the only money paths are `POST /billing/topup` and contract transfer. Subscriptions retired (ADR-0036); recurring collection is an auto-top-up mandate on the prepaid balance, contract-derived (ADR-0038). Grants are a separate ledger, deposit-gated (ADR-0037/0042) — no unconditional signup credit.
- **Private deploy (ADR-0039):** the only sellable private form is (b) full private-deployment licence priced per environment-year incl. maintenance; form (a) customer-boundary data plane is unbuilt. A `VPC-bound Deployment` may only claim 构件收敛 — weights/datasets/checkpoints stay in the customer VPC; traffic does not.
- **Red lines:** unit gross margin after infra >55%; B-class NDR >130%; free-tier spot cost ≤¥30k/mo.
- **Talk-track bans:** never claim prompts/completions/data stay out of our network unless the sentence names the delivery form that delivers it; never "X% cheaper than a competitor" — say "数据集到 endpoint 一天"; the "缩容到零 ¥0" slogan is retired (Track B keeps warm in-window; the per-token claim retired with Track A — see `docs/landing-copy.md` §2).
- **Moat judgment:** BlobCache/state machine = fake moat (erasable in ~6 months); real = billing-as-audit-proof + lineage/eval/rollback non-portability (re-migration cost >¥50k).

## Brand Personality

Extracted from committed tokens — no interview claim, only what ships. Values and enforceable visual rules live in `DESIGN.md` (§2–§6); this section states character only.

- **Precise · restrained · engineered.** Monospace is the system label voice, serif is reserved for titles, and the enterprise black/terminal surface carries landing and console alike — indigo is the single saturated signal, so it reads as a status layer rather than a palette.
- **Blueprint / terminal confidence.** Vitreous command-code blocks, corner markers, marquee rhythm bands, scan-dot, data-bar, `grid-reveal`/`stamp` keyframes — language borrowed from chip bring-up and observability, not marketing ornament.
- **Quiet until state matters.** Saturation is reserved for state: `stateBadge()` / `badge.tsx` is the sole owner of terminal colors, `Retry-After:5s` on `503 cold_start` (see `frontend-contract.md` §4.3), and load knobs stay honest.

Voice: terse, monospace-annotated, envelope-peeled. Errors show `code:message` (`domain.CODE`, e.g. `model-registry.MODEL_NOT_FOUND`, `api-gateway.TOKEN_RATE_LIMITED`) + Retry, not euphemisms. `JsonViewer`/`CopyableId` + `unwrap` helpers instead of `JSON.stringify` in JSX — legibility over cleverness.

## Anti-references

Extracted from guards and bans already enforced in the repo (each maps to a `check:tokens` guard in `.token-baseline.json` or a `DESIGN.md` §6 Don't — the enforcement list belongs there; this list is the *why*):

- **Generic SaaS template** — hero-metric blocks (`big number · small label · gradient accent`), identical `icon+heading+text` card grids, purple gradients, warm cream/sand body tint. Rejected because this product's credibility is machine-readable state, not decoration.
- **2023-era eyebrow scaffolding** — tiny uppercase tracked kickers and numbered section markers as reflex. Numbers appear only where order carries information: the landing page's four blocks are a real reading sequence — `LANDING_SECTIONS` in `src/pages/landing/content.ts` is the single source for 01–04 (sovereignty → mechanism → compare → pricing), and both the right-edge rail and each section header derive their figure number from `sectionIndex()`. The decision sequence *is* the number. The hero and the closing block stay out of that array for the same reason: neither is one of the reader's decisions.
- **Glassmorphism, side-stripe accents, gradient text** — decorative `border-left >1px`, `background-clip:text` with gradient, blur/glass cards. Replaced by full borders, background tints, leading numbers/icons, or nothing.
- **Speculative chrome** — no speculative features, no unrequested flexibility, no error handling for impossible scenarios (per `AGENTS.md` simplicity). `cn()` is `filter(Boolean).join(' ')` — no `clsx`/`tw-merge`.

## Design Principles

Derived from the lifecycle, not visual rules:

1. **Show the state machine.** The deployment and training lifecycles are the interface, not metadata. Poll every `3s`/`5s` until `pollWhile` reports terminal, disable transitions that would `409 INVALID_STATE_TRANSITION`, surface `Retry-After` and `cold_start` as first-class UI — never a silent spinner.
2. **Derive, don't guess.** Detection → plan is the platform's job (`5-level fallback`, `auto` sizing, cost preview). The console declares usage and lets the platform solve the machine (ADR-0052) — it never sizes one itself. The console earns trust by refusing to be wrong quietly.
3. **Content is addressable, history is lineage.** Uploads dedup on `sha256` (`blobs/{sha256}`), versions are immutable, lineage (`upload|fine_tune`) is durable, `outputVersionId` links training to registry. Re-deploy hits BlobCache in `1.1s` — cache isn't an optimization, it's the proof of provenance.
4. **Two auth surfaces, never mixed.** Control-plane (`credentials:"include"` cookie) and gateway (`Authorization: Bearer sk-*`, `credentials:"omit"`) are visually and semantically distinct — Playground makes `model = deployment.name` (not id) explicit, and failures branch (`ApiError {code,message,status,retryAfter}` vs `GatewayApiError {error:{type,code,retry_after}}`) with matched UI (redirect to login vs re-issue key / backoff).
5. **Cost is a design token.** The reserved quote's four duration tiers with their prices beside the declaration (preview ≡ bill — the same number the purchase debits), the training cost preview (ONE number, no rate), the settled CNY amount on the billing lines, and `GET /billing/storage/usage?startDate=&endDate=` — pricing is rendered beside the declaration, not in a separate billing ghetto. **No rate, no card-second quantity and no card-hour unit reaches a tenant face** (the card-hour ledger is operator-only). The window is the buyer's own choice; when the chosen one is off offer the console falls back to the first **offered** tier.

## Accessibility & Inclusion

Keep current level — **WCAG AA, no new scope.**

Committed and guarded:

- Contrast: body text ≥4.5:1, large ≥3:1, placeholder ≥4.5:1; OKLCH ramps (`--ink` vs `--surface`) verified, not muted-gray on tinted near-white. Muted still meets AA (`--ink-muted` / `--ink-subtle` with darker shade of background hue on colored cards).
- Keyboard: global `*:focus-visible 2px solid var(--ring)` with offset; `CommandPalette`, `Layout` rail/drawer, and all `IconButton`/`Input` primitives are focus-ringed.
- Motion: a 20-token motion system (10 `--motion-duration-*` tiers, 6 `--motion-ease-*` easings, 4 `--motion-stagger-step-*` steps); `prefers-reduced-motion: reduce` collapses every animation — a global `animation-duration: 0.01ms` fallback for all of them, plus explicit `animation: none` branches on the landing set (grid-reveal, scan, typewriter, the hero stagger, the closed-loop gate ring).
- Color independence: state never by color alone — `stateBadge` pairs hue with label/icon, `ToastProvider` + per-page `code:message` + Retry show error text.
- Typography: prose caps live per component (`max-w-[60ch]`…`[70ch]`, the widest is the Docs intro), `fontSize` scale `h1 clamp(1.875rem,4vw,2.5rem)→aux 0.875rem` (the smallest step is `eyebrow 0.6875rem`), `text-wrap: balance` on headings; the families stay paired on purpose — Public Sans (body) + Source Serif 4 (headings) + JetBrains Mono (system voice), with Geist only for display titles.
- Targets: `z-index` is a monotonic scale (`0/10/20/30/40/50/60` — 50 carries the dropdowns, modals and toasts, 60 the skip link (the route-progress-bar CSS rule shares 60 but nothing mounts it today)), no arbitrary `999`; layouts honor `overflow` stacking (the dropdown anchors with `absolute` inside its `relative` wrapper — no portal — so a trigger inside a clipping container would cut the panel off).

Toolchain: no `eslint`/`prettier` in repo; the gate is `pnpm verify` (check:tokens → check:design-tokens → typecheck → lint → vitest → sync:openapi:check → check:public-rate-card → check:gpu-bands → check:docs), enforced by the pre-push hook — there is no CI (GitHub Actions deliberately not used). Accessibility checks are manual + token-guard (`check:tokens`).
