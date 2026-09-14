---
last-verified: 2026-09-10
verified-against: 236e085cc33223aa804372cbc1f3893fb7b0764a
agent-audience: context
---

# Repository Guidelines

## Project Overview

Vite 6 + React 19 SPA console for **Togence** — LLM lifecycle: model upload/versioning/detection → sizing & deploy planning → autoscaled deployments (cold-start aware) → gateway SSE inference (Playground) → datasets/training/eval/quantization. Backend is SaasKit control-plane (`F:/InferenceAndTrain`) with HttpOnly cookie auth + org-scoped APIs. Frontend is read-heavy, org-isolated, SSE-streaming.

## Development Commands

Package manager **pnpm** (lockfile v9). Node ≥22 (`node:22-alpine`). No `packageManager`/`engines` — use `corepack enable`.

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev                         # Vite :5173, 24 prefixes → :3000
pnpm build                       # prebuild (check:tokens) + tsc --noEmit && vite build → dist/ (sourcemap)
pnpm preview                     # serve dist
pnpm typecheck                   # tsc --noEmit (CI gate)
pnpm check:tokens                # Paper×Clay×Sage guard vs .token-baseline.json
pnpm check:docs                  # doc freshness (verified-against staleness) + relative-link guard
pnpm sync:openapi                # copy openapi.yaml from ../InferenceAndTrain/docs/openapi.yaml
pnpm sync:openapi:check          # CI drift check (sha256 8-char, exit 1)
pnpm gen:types                   # openapi-typescript openapi.yaml -o src/types/openapi.d.ts
npx vitest run                   # tests (no "test" script — run via npx)
# Backend-less mode: set VITE_MOCK="true" in .env → mock/ serves all 24 prefixes
# in-process (dev + preview); demo login test@example.com / Test1234! — see mock/README.md
```

**Env:** `cp .env.example .env` — `VITE_API_BASE=""` (same-origin via proxy, recommended) + `VITE_MOCK` (`"true"` = in-process backend mock, `mock/`; `"false"`/unset = real backend on :3000). Staging `https://api.staging.example.com` needs CORS + `Allow-Credentials` + `SameSite=None`. Baked as `ARG VITE_API_BASE` at `docker build`. `.env` is gitignored; `.env.example` is source.

**Docker:** `docker compose up --build` — frontend `4173:80` (nginx `proxy_buffering off` for SSE, `try_files $uri /index.html`) `depends_on: backend`.

**Real backend (`VITE_MOCK=false`):** run `pnpm dev` in `F:/InferenceAndTrain` (:3000). Integration gotchas (2026-09-05, full log `docs/real-backend-integration-2026-09-05.md`): saaskit-pg publishes host **5434** — override `DATABASE_URL` (backend `.env` defaults to 5432); `session` cookie is `Secure` — fine on `http://localhost`, but curl/scripts must send `Cookie: session=…` by hand; uploads need real object storage (start MinIO + `STORAGE_S3_*`); never run the backend's full test suite while its dev server is up (shared lifecycle ticks → ~10 false failures).

**Verify (CI gate):** `pnpm typecheck && pnpm build && npx vitest run` + `curl http://localhost:5173/ready` (or `:3000/ready`).

## Design Constraints

Paper×Clay×Sage tokens are single source of truth (`src/index.css` vars → `tailwind.config.js`). Enforced by `pnpm check:tokens` (baseline `.token-baseline.json`, `prebuild` fails if debt increases). All colors OKLCH — see `src/index.css :root`.

- **No bare `rounded`** — forbidden (=4px). Use `rounded-control` (0.75rem), `rounded-card` (1rem), `rounded-row` (0.5rem), `rounded-pill` (9999px), or `rounded-md/lg/xl/2xl`. Guard: `bareRounded`.
- **No hard-coded `oklch(`** — never outside `src/index.css`. Use `text-ink`/`border-line`/`bg-surface`/`bg-clay`/`text-sage`. Guard: `oklch`.
- **No Tailwind default colors** — never `zinc-*`/`emerald-*`/`amber-*`/`red-*`/`blue-*`/`slate-*`/`gray-*` in `src/`. State colors via `stateBadge()`/`badge.tsx` only. Guard: `tailwind`.
- **No raw JSON in JSX** — never `JSON.stringify` in JSX; use `JsonViewer`/`CopyableId` + `unwrap` helpers. Guard: `jsonStringify` (baseline allows 1 in Playground).

## Architecture & Data Flow

```
Browser :5173 --(Vite proxy 24 prefixes)--> Backend :3000 --(SaasKit 17 modules)--> PG / S3 / GPU
         --(Bearer sk-* /v1/* via gatewayFetch)--> Gateway SSE
```

**Dual auth** (`frontend-contract.md §2`): control-plane `apiFetch` uses `credentials:"include"` + HttpOnly `session` cookie (all `/auth`, `/orgs`, `/models`, etc.); gateway `gatewayFetch` uses `Authorization: Bearer sk-*` on `/v1/*` with `credentials:"omit"` — `model` = deployment **name**, not id.

**State:** Zustand for auth/org (`src/stores/auth.ts`, `src/stores/org.ts`, `activeOrgId` in `localStorage[ACTIVE_ORG_KEY]`). `App.tsx:AuthGate` calls `refresh()` on mount (non-public paths); `Protected` guards → `/login`. TanStack Query for server state (`retry:1`, `refetchOnWindowFocus:false`, `staleTime:3000` in `src/main.tsx`) — never duplicate server state in Zustand.

**Org isolation:** Every org-scoped call injects `?orgId=activeOrgId` via `apiFetch(..., { orgId })` / `buildUrl`. Cross-org returns `404` not `403`. Never hardcode `orgId`.

**Envelope peeling:** Backend wraps `{data:T}`, `{success,data:T}`, or `{models:T[]}`. `src/lib/transport.ts` is the sole owner: `peelToCanonical` (exported, called inside `apiFetch`) canonicalizes all variants — generic collection/singleton keys live there (id-less domain objects `plan`/`result`/`estimate`/`catalog` are key-specific guard exceptions). Endpoint-specific shapes/URLs live in `src/lib/resources/*` (one documented unwrap per endpoint, only where the generic peeler cannot express it).

**Key flows:** Presigned upload (`sha256Hex` → `init-upload` → `PUT` → `complete` → `POST /models/:id/versions`), Sizing→Deploy (`DetectionResult` + `GET /gpu/catalog` → `POST /sizing/plan` → `POST /deployments` → poll `provisioning→ready`), SSE inference (`gatewayFetch` → `readSSE` `AsyncGenerator` with `503 cold_start`/`429` + `Retry-After`), polling via TanStack Query `refetchInterval` (interval constants in `src/lib/constants.ts`). See `frontend-contract.md §§7.1-7.4` for full sequences.

**State machines:** lifecycle enums, pollable/active/terminal sets and UI flow order live in `src/lib/states.ts` (pure leaf, no runtime imports) — pages, `src/types/api.ts` and `mock/db.ts` (type-only import) consume them; never re-declare a state set locally.

## Key Files & Directories

| Path | Purpose |
|------|---------|
| `src/main.tsx` | Entry — `QueryClient` (`retry:1`, `staleTime:3000`) + `ErrorBoundary` + `ToastProvider` → `App` |
| `src/App.tsx` | Router — `BrowserRouter`, `AuthGate`, `Protected(Layout)`, 19 lazy routes, `PUBLIC_PATHS` + `withSuspense` |
| `src/lib/api.ts` | **Core** — `ApiError`/`GatewayApiError`, `formatApiError`, `buildUrl`, `apiFetch`, `gatewayFetch`, `sseParseStream`/`readSSE` |
| `src/lib/transport.ts` | Envelope peeling — `peelEnvelope` + canonical `peelToCanonical` (exported; extend generic collection/singleton key lists here only) |
| `src/lib/resources/` | Thin per-resource modules owning URL+shape (`models`/`artifacts`/`deployments`/`sizing`/`gpu`/`training`/`datasets`/`evals`/`apiKeys`/`billing`/`observability`/`quantization`/`system`); React-free fetchers + cache-key builders — pages compose `useOrgQuery(resource.fetcher)` |
| `src/lib/queries.ts` | Org-scoped query module — `useOrgQuery`/`useOrgMutation`; owns queryKey+orgId injection, poll-until-terminal, error formatting |
| `src/lib/states.ts` | Resource state machines — enums, pollable/terminal sets, flow order; single source for pages + mock |
| `src/lib/constants.ts` | `ACTIVE_ORG_KEY`, polling intervals `DEPLOYMENT_POLL_MS`/`TRAINING_POLL_MS`/`EVAL_POLL_MS` (values live here — single source; consumed via `useOrgQuery` `pollWhile`) |
| `src/stores/auth.ts` | Session hydration (`/auth/me` fallback `/auth/session`, inline `peelToCanonical<User>`) |
| `src/stores/org.ts` | Org list, `ACTIVE_ORG_KEY` persistence, `createOrg` slugify (peel handles multiple response shapes) |
| `src/types/api.ts` | Hand-curated contracts (Deployment 9-state, TrainingJob 10-state, DetectionResult 14 families) — state unions imported/re-exported from `src/lib/states.ts` |
| `src/pages/` | 19 pages: `Landing`, `Login`, `Register`, `Dashboard`, `Models`, `ModelDetail`, `Datasets`, `Training`, `TrainingDetail`, `Eval`, `EvalDetail`, `Deployments`, `DeploymentDetail`, `Playground`, `ApiKeys`, `Billing`, `Observability`, `OrgMembers`, `NotFound`; `Quantization.tsx` is unrouted (route `/quantization` redirects to `/training?tab=quantize`; UI lives in `src/components/QuantizePanel.tsx`) |
| `src/components/` | `Layout.tsx` (header+rail+drawer, org switcher), `HealthProbe.tsx` (`GET /ready` 30s), `GpuSelectCards` (deploy GPU picker), `ServerlessEstimatePanel`, `QuantizePanel`, `JsonViewer`, `CopyableId`, `ui/` + `blueprint/` primitives |
| `src/i18n/` + `src/locales/{en,zh}.json` | react-i18next zh/en — user-facing copy via `t()` and `labelKey`/`subKey` in `src/lib/nav.ts`; no hardcoded copy in pages |
| `vite.config.ts` | Alias `@` + 24 proxy prefixes (**authoritative prefix list** — mirrors `F:/InferenceAndTrain/web/vite.config.ts`) + `test:{jsdom,globals,include}` |
| `openapi.yaml` | OpenAPI 3.1.0 — **never edit** (source `../InferenceAndTrain/docs/openapi.yaml`) |
| `frontend-contract.md` / `frontend-quickstart.md` | Semantics & runbook (state machines, error envelope, SSE/upload flows; staging vs local vs mock) |
| `nginx.conf` / `Dockerfile` / `docker-compose.yml` | Prod SPA fallback + regex proxy 24 prefixes → `backend:3000` (`proxy_buffering off` for SSE); multi-stage `node:22→nginx:alpine` `4173:80` |
| `scripts/` + `.token-baseline.json` | `scripts/sync-openapi.mjs` (sha256 8-char drift), `scripts/check-tokens.mjs` (token guard baseline), `scripts/check-docs.mjs` (doc freshness + relative-link guard) |
| `mock/` | **In-process backend mock** (`VITE_MOCK=true`, dev+preview) — full API surface, state machines, SSE gateway, seed data; never imported by `src/`; see `mock/README.md` |

Proxy 24 prefixes (authoritative list: `vite.config.ts` proxy block): `/auth`, `/orgs`, `/billing`, `/audit`, `/notifications`, `/api-keys`, `/webhooks`, `/health`, `/ready`, `/models`, `/deployments`, `/training`, `/eval`, `/datasets`, `/gpu`, `/sizing`, `/dispatch`, `/pool`, `/queue`, `/quantization`, `/v1`, `/observability`, `/artifacts`, `/hub-import` (18 SPA-like use `bypassHtml` → `/index.html`; nginx mirrors with `~ ^/(…)` + `proxy_buffering off`/`proxy_cache off`).

## Code Conventions

**TypeScript:** `strict` + `noUncheckedIndexedAccess` + `isolatedModules` (`ES2022`/`ESNext`/`bundler`, `@/*`→`src/*`, `jsx:react-jsx`). `src/vite-env.d.ts` types `VITE_API_BASE`. `cn()` in `src/lib/utils.ts` is `filter(Boolean).join(' ')` (no `clsx`/`tw-merge`).

**Naming:** Components `PascalCase`, hooks `use*`, stores `useAuth`/`useOrg`, constants `SCREAMING_SNAKE` (`DEPLOYMENT_POLL_MS`), nav from `src/lib/nav.ts:NAV_ITEMS`.

**Errors:** `ApiError` (`{code:"domain.CODE",message}`, `status`, `retryAfter`) vs `GatewayApiError` (`{error:{type,code,retry_after}}`) in `src/lib/api.ts` — `parseError` branches on shape + `Retry-After` header. Display via `ErrorBoundary` + per-page `code:message` + Retry (no `InlineError` export); render error strings via `formatApiError(e, fallback)` (ApiError → `code: message`, other Error → message) instead of inline ternaries. `429→retryAfter`, `503→cold_start` (Retry-After:5s per frontend-contract §4.3).

```ts
const model = await fetchModel(activeOrgId, modelId)   // from @/lib/resources/models
const res = await gatewayFetch('/v1/chat/completions', apiKey, { model: deployment.name, stream: true })
for await (const chunk of readSSE(res)) { /* delta */ }
```

**Async:** `async/await`; `readSSE` is `AsyncGenerator<string>`; poll via `useOrgQuery` `pollWhile` (C1 predicates from `src/lib/states.ts`) until terminal state, not fixed count.

**Routing:** `BrowserRouter` in `src/App.tsx` with `PUBLIC_PATHS=['/','/login','/register']`, `withSuspense`+`RouteFallback`, `*`→in-console `NotFound` (keeps shell context; legacy aliases `keys`/`quantization`/`gpu` redirect to semantic equivalents via `PreserveRedirect`). Mirror proxy prefixes in `vite.config.ts` + `nginx.conf` when adding routes.

**Boundaries (verifiable):**
- Never edit `openapi.yaml` — run `pnpm sync:openapi` (source `../InferenceAndTrain/docs/openapi.yaml`); `pnpm sync:openapi:check` fails on drift.
- Never hardcode `orgId` — use `useOrg().activeOrgId` + `apiFetch(...,{orgId})`, or `useOrgQuery`/`useOrgMutation` (org injection built in).
- Never use bare `fetch` — use `apiFetch` (cookie) / `gatewayFetch` (Bearer `sk-*`).
- Never duplicate envelope unwrapping — two tiers: generic collection/singleton keys in `src/lib/transport.ts` (`peelToCanonical`, the function `apiFetch` runs); endpoint-specific shapes/URLs in `src/lib/resources/*`. Pages never hand-unwrap (`'x' in payload`) or inline resource URLs — they compose `useOrgQuery(resource.fetcher)`.
- Never re-declare resource state machines (unions/role sets/flows) — import from `src/lib/states.ts` (mock: type-only import; `mock/machines.ts` keeps its own 4-state advance flow).
- No `eslint`/`prettier` — `pnpm lint`/`format` do not exist.

## Git Workflow & Boundaries

- **Branch:** `master` (no `main`). Conventional commits: `feat:`, `fix:`, `chore(checkpoint):`, `style(…):` — see `git log --oneline`.
- **No CI workflows** (`.github/workflows` absent). Closest CI gate: `pnpm typecheck && pnpm build && npx vitest run`.
- **Backend boundary:** `F:/InferenceAndTrain` owns control-plane, `SaasKit` modules, and `openapi.yaml` source. Frontend owns only `F:/InferenceFrontEnd` + consumes `openapi.yaml` read-only.
- **Docs governance:** root docs carry `last-verified`/`verified-against` frontmatter — bump both on any substantive edit (`verified-against` = HEAD at edit time). `pnpm check:docs` flags stale stamps (>20 commits behind HEAD; error under `DOC_STRICT=1`) and broken relative links. `docs/` decision records and integration logs are point-in-time — keep a `status:` line in frontmatter, don't treat them as living specs.
- **Ignored:** `node_modules`, `dist`, `.env`, `.env.local`, `*.log` (see `.gitignore`). Never commit `.env`.

## Testing & QA

`vitest 4.1.11` + `jsdom 30.0.1`; `vite.config.ts:test:{ environment:'jsdom', globals:true, include:['src/**/*.test.ts','src/**/*.test.tsx','mock/**/*.test.ts'] }`. Specs: `src/lib/transport.contract.test.ts` (envelope peeling, mocks `fetch`), `src/lib/unwrap.test.ts` (`// @ts-nocheck`), `src/i18n/locale.test.ts` (locale parity), plus mock suites `mock/contract.test.ts` (wire shapes vs console peelers), `mock/gateway.test.ts` (SSE/cold-start/429), `mock/eval.test.ts` (eval runs), `mock/machines.test.ts` (fake-clock state machines) with harness `mock/testkit.ts`. No `test` script in `package.json` — run `npx vitest run`. No `setupFiles`, no `@testing-library/react`/`jest-dom`/`msw`, no coverage, no `e2e/`/Playwright, no `.github/workflows`.

```bash
npx vitest run                              # single run
npx vitest run src/lib/transport.contract.test.ts
pnpm typecheck && npx vitest run            # type + tests
```

Manual collection: `frontend-postman.json` (`{{baseUrl}}`/`{{orgId}}`/`{{apiKey}}`, 19 requests). Prime candidates for new tests: `src/lib/queries.ts` org-key/pollWhile mechanics, `src/lib/api.ts` error branching, `src/stores/auth.ts` session fallback, `sha256Hex` upload.
