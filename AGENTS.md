---
last-verified: 2026-10-21
verified-against: e5bd1da4ed00603d0a3237dd7b189d61f6e495b4
agent-audience: context
---

# Repository Guidelines

## Project Overview

Vite 6 + React 19 + TypeScript SPA console for **Togence** — LLM lifecycle: model hub-import/versioning/detection → reserved deploy declaration & purchase → autoscaled deployments (cold-start aware) → gateway SSE inference (Playground) → datasets/training/eval. Read-heavy, org-isolated, SSE-streaming.

Backend is the SaasKit control-plane at `F:/InferenceAndTrain` (HttpOnly cookie auth, org-scoped APIs). This repo owns the console only and consumes the backend's `openapi.yaml` read-only.

## Architecture & Data Flow

```
Browser :5173 ──(vite proxy /api + /health + /ready)──> Backend :3000 ──> PG / S3 / GPU
   │                                                        (apiFetch, cookie session)
   └──(gatewayFetch, Bearer sk-*, credentials:omit)──> Gateway /v1/*  ── SSE ──> Playground
```

- **Dual auth** — control-plane `apiFetch` (`src/lib/api.ts`) uses `credentials:"include"` + HttpOnly `session` cookie; gateway `gatewayFetch` uses `Authorization: Bearer sk-*` on `/v1/*`. `model` = deployment **name**, not id.
- **Reserved endpoints hide the machine (ADR-0052)** — the buyer declares the model, the version and three usage numbers (speed, context, peak concurrency) to `POST /deployments/reserved/quote`; the platform answers **always 200** with a body discriminated on `sellable` — the sellable half carries the opaque `handle`, the priced `echo` (the ladder-normalized rungs) and the four all-inclusive tiers, the unsellable half carries the named reasons and the one-click counterfactuals. The purchase body carries **only** the `handle` (+ duration, name, projectId) — no `plan`, no GPU type, no GPU count and no `idempotencyKey` (the handle IS the key: a replay returns the original deployment without a second debit). The reserved wizard path never enters sizing and never shows the GPU picker — the metered sizing routes are gone from the console (2026-10-20 部署面切流: the deploy path is reserved-only, so it never sizes a machine). **付款即启动**: the purchase IS the bring-up — the backend starts the deployment inside the reserved purchase, so the console issues exactly ONE request (no second `PATCH {action:'start'}`). The signed-in CTA deep link is `/deployments?new=1` — the retired `?selectGpu=1` has no alias, and `?new=1` is a one-shot verb that `Deployments.tsx` strips from the URL once the wizard opens. No reserved surface renders card type, card count, band, TP/PP, VRAM, unit rate or markup — the only reserved price surface is the quote.
- **An empty menu is a refusal, and it quotes nothing (ADR-0052 §#60)** — `GET /deployments/reserved/options` answers an empty matrix with the platform's own REFUSAL PACKET (`reasons[]` + `alternatives[]` — the same shapes the quote refusal carries), so `StepReservedDeclaration.tsx` renders the platform's verdict and never composes a counterfactual of its own. An empty menu means the buyer never chose a rung, so there is no declaration to price: `useReservedPath.ts` sends **no quote** and the packet IS the answer. The wire's refusal vocabulary stays exactly two codes (`no_measurement` | `over_limit`); the finer diagnosis stays in `detail`.
- **The eval face is a promise and a price, never the machine (map #40, #58/#61/#62)** — the tenant's `EvalRun` carries no card, no card-seconds and no price basis: a leg summary is `{leg, versionId, avgScore, passRate, passedCount, totalCount, chargedCny}` and `run.quote` is the white-labelled `{priceCents, chargedOn, tier, samples, expectedWallSeconds}`. **One fee slot** — `chargedCny` is what the customer was actually charged (run level, leg level, billing row); the measured cost, the rate and the words 「档位」/「实测」 never reach the console. A **failed** run that had already drawn is visible: `GET /eval/runs/:id` carries `settledLegs` and `GET /billing/eval/charges` carries the run with `id: null` + `partiallyCharged: true`; `src/lib/evalCharge.ts` owns the marker predicate.
- **The billing face names no machine (ADR-0052 §billing face)** — a tenant's price is the QUOTE for its own declaration, so the published band table is retired: `GET /deployments/reserved/packages` is gone from the backend and from the mock (the route is not mounted — the mock answers "no mock route"), the Billing page publishes no package price, and `pricing.packageRule` says the price comes from the quote. The inference billing line names no card either: `gpuType`/`gpuCount` are gone from `GET /billing/inference/lines` (the card stays on the billing row as the metering basis), so `InferenceLinesCard` has no card column. What stays: the operator card-hour ledger (band rows are operator-only, ADR-0041). The PUBLIC landing/calculator price mirror is gone too — see the public-face bullet below.
- **The training face names no machine (ADR-0052 §the training face)** — the tenant declares the JOB (base version, dataset, method, hyperparameters) and the platform declares the MACHINE: the submit body carries **no `gpuType`, no `gpuCount`** and the job entity, the list, the detail and the training progress read publish no card (`src/lib/resources/training.ts` projects the tenant view; a card in a request body is ignored, never honoured). The console has **no GPU catalog client** any more — the `GET /gpu/catalog` route has no console consumer, and the training form, the job list, the job detail and the observability progress read show no card. The cost preview is ONE number: `POST /billing/training/estimate {modelSizeB,datasetRows,method,epochs}` → `{estimate:{priceCents,confidence}}` (no rate, no basis, no margin, no card-seconds) and it offers `lora|qlora` only. The estimate and the locked quote share the platform's derivation and its price function but are NOT the same number — the estimate prices a row-count heuristic, the quote prices the dataset's measured tokens.
- **The public face declares a workload, and the platform publishes the price (ADR-0052 §public face)** — the reader declares (model size, context length, peak concurrency) and gets one all-inclusive price per duration window; the landing price table, `/calculator` and the landing hero all read the SAME generated rate card `src/lib/publicRateCard.generated.ts` (written by the backend's `F:/InferenceAndTrain/scripts/public-rate-card.ts` from the platform's own `reservedEndpointPriceCents`), so they cannot diverge. **No hand-kept frontend price table** — a price change is a backend change plus a regeneration, and `pnpm check:public-rate-card` (in `pnpm verify`) fails on drift. The published shape names **no** band, card count, card type, provider, card-hour rate, tier multiplier or window seconds; the rate card's price classes are opaque (`c1…c8`). A workload outside the published envelope gets **no number** (the page falls back to 「按需报价」) — never a guess. The published price is a **floor** (the page says 起); the console quote is the commitment. `/calculator` stays pure front-end: no business API call, only the session probe and the anonymous funnel beacon. The self-host column is the **reader's own** machine (`SelfHostCardClass` 24GB/48GB/80GB/96GB), so the two columns no longer claim the same capacity and `MonthlyComparison.ratio === null` means the multiple sentence is absent.
- **One URL join** — call sites pass unprefixed paths (`/models`); `buildUrl` prepends `VITE_API_BASE + "/api"` exactly once. Only the root probes `/health` `/ready` skip the prefix. `buildUrl` rejects absolute/protocol-relative paths.
- **Envelope invariant** — `peelEnvelope` in `src/lib/transport.ts` is the ONLY transform `apiFetch` runs: strip standard `{data:T}` / `{success,data:T}` layers (≤4 deep), never guess keys. A heuristic peeler silently drops siblings (`{job,progress}` → `job`) and lets a new backend sibling flip a fetcher's return type. Endpoint-specific keyed shapes are dug once in `src/lib/resources/*` (`{jobs:T[]}` → `.jobs`; multi-part payloads returned whole).
- **Org scoping** — every org-scoped call injects `?orgId=` through `apiFetch(..., { orgId })` / `useOrgQuery`. Cross-org returns `404`, never `403`. Page-URL `?orgId=` is owned solely by `OrgRouteGate` (wraps `Layout`'s `Outlet`).
- **State** — Zustand for auth/org/locale (`src/stores/*`), TanStack Query for server state (`src/lib/queryClient.ts`: `retry:1`, `staleTime:3000`, no window-focus refetch). Never duplicate server state in Zustand.
- **Session teardown** — logout, definitive 401, and every login/register call `teardownSession()` (`src/lib/session.ts`): clears QueryClient, org store, `togence:active-org`, and tenant keys (gateway `sk-*`, `togence:mpu:*`). Everything else survives an account switch.
- **Key flows** — presigned upload (`src/lib/upload.ts`: worker sha256 → init → PUT → complete; ≥`MULTIPART_THRESHOLD` uses multipart with localStorage resume) → `POST /models/:id/versions {blobs,lineageType:'fine_tune',parentVersionId}` (ADR-0045); egress via per-blob presigned GET (`src/lib/presign-download.ts`, streams to a Blob so the real filename survives); inference via `gatewayFetch` + `readSSE` (`AsyncGenerator<SSEEvent>`, `[DONE]` filtered) with `503 cold_start` / `429 Retry-After` handled by `src/lib/request-policy.ts`; polling via `useOrgQuery` `pollWhile` until terminal.

## Key Directories

| Path | Purpose |
|---|---|
| `src/lib/` | React-free logic: transport, state machines, key registries, pure calculators (46 modules) |
| `src/lib/resources/` | One module per API domain — `*Keys` factories + fetchers that dig their own shape (21 modules) |
| `src/pages/` | Route components + page-local subcomponents/hooks (`landing/`, `billing/`, `playground/`, `deployments/`, `training/`, `model-detail/`, …) |
| `src/components/` | App chrome + shared components; `ui/` = 14 design-system primitives, `blueprint/` = Paper-Blueprint shells |
| `src/stores/` | `useAuth`, `useOrg`, `useLocale` |
| `src/i18n/` + `src/locales/` | i18next bootstrap/config; `src/locales/zh.json` + `src/locales/en.json` (nested key namespaces per surface) |
| `src/types/` | Hand-written `src/types/api.ts`; `src/types/openapi.d.ts` is GENERATED — never edit |
| `src/test/testkit.tsx` | Repo `renderHook`/`flush`/`seedOrg` harness (no @testing-library) |
| `mock/` | In-process backend for the `/api` namespace, wired by a Vite plugin (not imported by `src/`) |
| `scripts/` | `check-tokens.mjs`, `check-docs.mjs`, `sync-openapi.mjs`, `install-hooks.mjs` |

## Development Commands

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev                     # Vite :5173, proxies /api + /health /ready → :3000
pnpm build                   # prebuild (check:tokens) + tsc --noEmit + vite build → dist/
pnpm typecheck               # tsc --noEmit — src/ ONLY (mock/ + vite.config.ts are not covered)
pnpm lint                    # oxlint (correctness = error)
pnpm check:tokens            # design-token debt ratchet vs .token-baseline.json
pnpm check:docs              # doc stamps + relative links (NOT part of verify — run it when editing docs)
pnpm check:public-rate-card  # the public rate card matches the backend's prices (needs ../InferenceAndTrain)
pnpm sync:openapi            # backend openapi.yaml → root + filtered public pair + regen types
pnpm sync:openapi:check      # sha8 drift check on all 4 artifacts (needs ../InferenceAndTrain)
npx vitest run               # tests — there is NO `test` script
npx vitest run src/lib/transport.contract.test.ts
pnpm verify                  # THE gate: check:tokens → typecheck → lint → vitest → sync:openapi:check → check:public-rate-card
docker compose up --build    # frontend :4173 → nginx → external backend
```

There is no `format` script and no formatter configured.

## Code Conventions & Common Patterns

**TypeScript** — `strict` + `noUncheckedIndexedAccess` + `isolatedModules`, `target ES2022`, `jsx: react-jsx`, alias `@/*` → `src/*`. Naming: components `PascalCase`, hooks `use*`, constants `SCREAMING_SNAKE`. `cn()` in `src/lib/utils.ts` is `filter(Boolean).join(' ')` — no clsx/tw-merge. Async is `async/await`; no raw callbacks chains.

**Single-owner leaves — never re-declare locally:**

| Module | Owns |
|---|---|
| `src/lib/states.ts` | Wire state unions, pollable/active/terminal sets, predicates, UI flow order. Pure leaf, type-only imports (mock may `import type` and stay runtime-decoupled) |
| `src/lib/storageKeys.ts` | Every `localStorage`/`sessionStorage` key, `STORE_VERSION` + `migrateLegacyStorage()`. Raw key literals are a lint-level bug |
| `src/lib/nav.ts` | `ROUTE_MANIFEST` — the only hand-kept route list; `NAV_ITEMS`/`NAV_GROUPS`/`MOBILE_*` are derived |
| `src/lib/constants.ts` | Poll intervals, upload limits; `ACTIVE_ORG_KEY` re-exports `SK.activeOrg` (registry owns the literal) |
| `src/lib/publicLocale.ts` | `PUBLIC_PATHS` (`/`, `/login`, `/register`, `/privacy`, `/terms`, `/docs`, `/calculator`) + `/en` variants |
| `src/lib/error-taxonomy.ts` | One home for error meaning (`classifyCode`, `explainError`), matched on the code leaf only |
| `src/lib/unwrap.ts` | View formatting only — explicitly NOT envelope peeling |

**Boundaries (mechanically enforced):**

- Never bare `fetch` — `.oxlintrc.json` sets `no-restricted-globals: fetch` to **error** (exemptions: `src/lib/api.ts`, `src/lib/report.ts`, `src/lib/presign-download.ts`, `src/pages/Docs.tsx`, `src/pages/docs/spec.ts`, `mock/`, tests).
- Never hand-write query-key arrays — keys are `[domain, orgId, ...]` from `*Keys` factories; `orgId` at index 1. Invalidate via `xxxKeys.all(activeOrgId)`.
- Never hand-write `?orgId=` in links/pages; never hardcode an orgId.
- Never re-declare a state set, never duplicate envelope unwrapping, never add directory-level re-export barrels (one documented exception: `src/components/ui/list-row.tsx`).
- Never edit `openapi.yaml`, `public/openapi.yaml`, `public/openapi.json`, `src/types/openapi.d.ts` — run `pnpm sync:openapi`; drift fails the gate.
- File size: `max-lines: 500` (oxlint **warn**). Recorded exceptions: `src/types/openapi.d.ts` (generator cannot split modules, file must stay committed) and `mock/rows.ts` (the mock's one schema module — splitting it would fragment the row types every handler imports).

**Design tokens** (`src/index.css` → `tailwind.config.js`) — enforced by `pnpm check:tokens` against a never-increasing baseline (5 categories):

| Guard | Rule |
|---|---|
| `bareRounded` | No bare `rounded` (DEFAULT = 10px). Use `rounded-control` (8px) / `rounded-card` (16px) / `rounded-row` (12px) / `rounded-pill`/`rounded-full` |
| `oklch` | No hard-coded `oklch(` outside `src/index.css`; use `bg-enterprise-*` / `text-enterprise-*` / `border-enterprise-*` |
| `tailwind` | No default palette (`zinc-*`, `emerald-*`, `red-*`, …). State colors only via `stateBadge()` / `src/components/ui/badge.tsx` |
| `jsonStringify` | No raw JSON in JSX — use `JsonViewer` / `CopyableId` / `unwrap` helpers |
| `hex` | No raw `#rrggbb` literals — they ignore theme remap and contrast tooling |

**Routing** — every page is `lazy(...)`; `PAGES: Record<NavPath, …>` makes `tsc` fail if a manifest entry has no page. Index routes are generated from `ROUTE_MANIFEST`; detail routes (`*/:id`) stay handwritten. `withSuspense` wraps each element in `RouteErrorBoundary` OUTSIDE `Suspense` so lazy-chunk load failures are caught per route. `*` → in-console `NotFound`. Public-page language switch is real navigation (`/en/*` is the hreflang/OG premise); console language is preference-driven.

**Errors** — `ApiError` (`{code,message}`, `status`, `retryAfter`) vs `GatewayApiError` (`{error:{type,code}}`), classified by `classifyErrorBody`. Display via `formatApiError(e, fallback)` (`ApiError` → `code: message`), never inline ternaries. `Retry-After` is parsed in exactly one place (`parseRetryAfter`).

**UX** — list pages: `BlueprintShell` + `PageHeader` (`titleKey`/`descriptionKey`, count `Badge` + primary `Button` in `actions`) + collapsible create panel. Async trio: `ListSkeleton` → `ListError` (`formatApiError` + `onRetry={refetch}`) → `EmptyState`/`ListEmpty` (`variant="filtered"` + `onClearFilters` for filtered-empty). No-org branch is never hand-rolled — `useOrgGuard({titleKey, descKey})` + `openOrgPicker()` from `src/components/OrgGuard.tsx`. Detail pages: breadcrumb back-link to the entity list, `DetailList`, `CopyableId`. Destructive/billing/permission actions go through `ConfirmDialog`; always `Button`, never raw `<button>`.

## Important Files

- **Entry** — `src/main.tsx` (`installGlobalErrorReporters()` → `ErrorBoundary` → `QueryClientProvider` → `ToastProvider` → `<App/>`; CSS import order is the cascade order), `src/App.tsx` (router, gates, generated routes).
- **Config** — `vite.config.ts` (plugins, alias, dev proxy, two HTML entries, vitest block), `tsconfig.json` + `tsconfig.node.json`, `.oxlintrc.json`, `tailwind.config.js`, `postcss.config.js`, `nginx.conf`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `.token-baseline.json`, `.githooks/pre-push`.
- **Docs** — `frontend-contract.md` (console-side wire semantics, error catalog, state machines, flow sequences; the backend copy is normative for the wire), `docs/deploy.md` (runbook, env scope, real-backend gotchas — read before editing `nginx.conf`), `docs/key-files.md` (file index), `DESIGN.md`, `mock/README.md`. ADR home is the backend repo's `docs/adr`.
- **Env** — `VITE_API_BASE`, `VITE_MOCK`, `VITE_DEMO`, `VITE_AUTH_CLOSED`, `SOURCE_COMMIT` (build-time), plus runtime `BACKEND_UPSTREAM` / `CSP_CONNECT_SRC` for nginx. `.env` is gitignored; `.env.example` is the source.

## Runtime/Tooling Preferences

- **pnpm** (lockfile v9), Node ≥22 (`node:22-alpine` in `Dockerfile`; `.agent/mise.toml` pins node 22 / pnpm 11). No `packageManager`/`engines` fields — use `corepack enable`. `pnpm-workspace.yaml` holds pnpm policy only (`allowBuilds.esbuild`, `undici` override); no workspace packages. `demo/` is a standalone subproject, excluded from the root build.
- **oxlint only** — no ESLint config, no Prettier. Correctness = error, react-strictness family = warn.
- **No CI** — `.github/` is deliberately absent; `.githooks/pre-push` runs `pnpm verify` and IS the gate. Auto-installed by the `prepare` script; manual equivalent `git config core.hooksPath .githooks`.
- **Docs are agent prompt surface** — root `*.md` + `docs/*.md` + `mock/*.md` carry `last-verified`/`verified-against` frontmatter (bump both on substantive edits; `verified-against` = HEAD at edit time), state only what is true today, and are checked by `pnpm check:docs` (stale stamps, broken links, struck text). Point-in-time records opt out via a `status:` frontmatter key.
- **Backend boundary** — this repo never edits `F:/InferenceAndTrain`.

## Testing & QA

- **Vitest 4.1.11 + jsdom 30.0.1**, config inlined in `vite.config.ts` (`environment:'jsdom'`, `globals:true`, include `src/**/*.test.ts(x)` + `mock/**/*.test.ts`). **68 suites** match those globs (55 in `src/`, 13 in `mock/`). No `setupFiles`, no coverage, no e2e, no @testing-library, no msw.
- **Conventions** — `describe`/`it`/`expect` only (no `test()`, no `.each`/`.skip`/`.only`); every suite imports explicitly from `vitest`. `globalThis.fetch` swaps for transport tests, `vi.mock('@/lib/api')` for hook tests, `vi.useFakeTimers` in exactly 3 files. Suites open with a `//` header naming the incident/ADR they guard.
- **Harnesses** — `src/test/testkit.tsx` (`renderHook`, `flush`, `seedOrg`, `withQueryClient`) for React; `mock/testkit.ts` (`call`/`callAsync`, `dig`, `FakeRes`, `makeDb`/`setNow` fake clock) for mock handlers.
- **Load-bearing suites** — `src/lib/transport.contract.test.ts` (envelope peeling); `mock/contract-{registry,auth,billing,deploy,projects,acquisition}.test.ts` (wire shapes vs console peelers); `src/lib/api.sse.test.ts` + `mock/gateway.test.ts` (SSE, cold start, 429); `src/lib/request-policy.test.ts` (exactly one retry); `mock/machines.test.ts` (fake-clock state machines); `src/i18n/locale.test.ts` (zh/en key parity + both `index.html` head copies); `src/i18n/count-keys.test.ts` (a key called with `count` must print that number — count=1 and count=2 must not render the same string); `src/lib/nav.test.ts` (mobile route coverage); `src/pages/sovereignty-claims.test.ts` (copy whitelist); `src/pages/landing-serif-coverage.test.tsx` (zh glyph subset); `src/edge-contract.test.ts` (nginx ↔ vite proxy + cache contract).
- **Guards outside vitest** — `scripts/check-tokens.mjs` (`pnpm check:tokens`, also `prebuild`; regenerate baseline manually with `node scripts/check-tokens.mjs --update-baseline`), `scripts/check-docs.mjs` (`pnpm check:docs`), `scripts/sync-openapi.mjs --check`, `tsc --noEmit`, oxlint.
- **Manual collection** — `frontend-postman.json` (20 requests; vars `baseUrl`/`orgId`/`apiKey`).
- **Backend-less runs** — `VITE_MOCK="true"` serves the `/api` namespace in-process in dev and preview; demo login `test@example.com` / `Test1234!`.
