---
doc-type: reference-index
status: living — mirrors the codebase; update when files are added/renamed
paths-scope: frontend
---

# Key Files & Directories

Reference index for the frontend repo. Lifted out of `AGENTS.md` to keep the resident guide under size budget — consult on demand, not every session.

| Path | Purpose |
|------|---------|
| `src/main.tsx` | Entry — `QueryClientProvider` (client in `src/lib/queryClient.ts`) + `ErrorBoundary` + `ToastProvider` → `App`; `purgeLegacyApiKeys()` boot cleanup |
| `src/App.tsx` | Router — `BrowserRouter`, `AuthGate`, `Protected(Layout)`, index routes + `gpu`/`quantization` aliases generated from `ROUTE_MANIFEST` (`PAGES: Record<NavPath>` enforces wiring), `PUBLIC_PATHS` + `withSuspense` |
| `src/lib/api.ts` | **Core** — `ApiError`/`GatewayApiError`, `formatApiError`, `buildUrl`, `apiFetch`, `gatewayFetch`, `sseParseStream`/`readSSE` |
| `src/lib/transport.ts` | Envelope peeling — `peelEnvelope` only (standard `{data}`/`{success,data}` layers; no key-name guessing — keyed shapes are dug in `src/lib/resources/*`) |
| `src/lib/resources/` | Thin per-resource modules owning URL+shape (`models`/`artifacts`/`deployments`/`sizing`/`gpu`/`training`/`datasets`/`evals`/`apiKeys`/`billing`/`observability`/`quantization`/`system`); React-free fetchers + cache-key builders — pages compose `useOrgQuery(resource.fetcher)` |
| `src/lib/queries.ts` | Org-scoped query module — `useOrgQuery`/`useOrgMutation`; owns queryKey+orgId injection, poll-until-terminal, error formatting |
| `src/lib/queryClient.ts` | TanStack `QueryClient` singleton (`retry:1`, `refetchOnWindowFocus:false`, `staleTime:3000`) — module-level so teardown can clear it |
| `src/lib/session.ts` | `teardownSession()` — wipes org store, `activeOrgId`, sessionStorage `sk-*` (`inference_api_key:{orgId}`), `upload:mpu:*`, query cache; called on logout / definitive 401 / every login+register. `purgeLegacyApiKeys()` — boot-time removal of the legacy localStorage key map |
| `src/lib/states.ts` | Resource state machines — enums, pollable/terminal sets, flow order; single source for pages + mock |
| `src/lib/upload.ts` | Upload pipeline — `uploadBlob(file, orgId, {signal,onProgress})`: Worker sha256 (`hash.worker.ts`→`hash.ts` incremental 64 MiB slices) → single presigned PUT < `MULTIPART_THRESHOLD`, S3 multipart ≥ (batched sign-parts, 4-way part pool, localStorage resume `upload:mpu:{sha256}`); `UploadError` codes `FILE_TOO_LARGE`/`UPLOAD_FAILED` |
| `src/lib/constants.ts` | `ACTIVE_ORG_KEY`, polling intervals `DEPLOYMENT_POLL_MS`/`TRAINING_POLL_MS`/`EVAL_POLL_MS` (values live here — single source; consumed via `useOrgQuery` `pollWhile`) |
| `src/stores/auth.ts` | Session hydration (`/auth/me`, digs `{user}` after the standard envelope peel) |
| `src/stores/org.ts` | Org list, `ACTIVE_ORG_KEY` persistence, `createOrg` slugify (digs `{orgs}`/`{org}` after the standard envelope peel) |
| `src/types/api.ts` | Wire contracts: generated-type aliases where the spec matches + hand-written where it doesn't (per-type divergence comments; DetectionResult 14 families, eval union refinements, framework shapes) — state unions imported/re-exported from `src/lib/states.ts` |
| `src/pages/` | 21 routed pages: `Landing`, `Login`, `Register`, `Dashboard`, `Models`, `ModelDetail`, `Datasets`, `Training`, `TrainingDetail`, `Eval`, `EvalDetail`, `Deployments`, `DeploymentDetail`, `Playground`, `ApiKeys`, `Billing`, `Contracts`, `Reservations`, `Observability`, `OrgMembers`, `NotFound`; `Quantization.tsx` is unrouted (route `/quantization` redirects to `/training?tab=quantize`; UI lives in `src/components/QuantizePanel.tsx`); page-local splits: `src/pages/billing/` `src/pages/deployments/` `src/pages/playground/` `src/pages/training/` hold each page's extracted hooks + views — the flat entry files keep the named exports `App.tsx` lazy-imports |
| `src/components/` | `Layout.tsx` (header+rail+drawer, org switcher), `HealthProbe.tsx` (`GET /ready` 30s), `GpuSelectCards` (deploy GPU picker), `ServerlessEstimatePanel`, `QuantizePanel`, `JsonViewer`, `CopyableId`, `ui/` + `blueprint/` primitives |
| `src/lib/nav.ts` | **Route manifest** — `ROUTE_MANIFEST` is the only hand-kept route/nav list (to/labelKey/subKey/keywords + group/mobile/redirectTo/deep); derives `NAV_ITEMS`/`HIDDEN_NAV_ITEMS`/`NAV_GROUPS`/`MOBILE_PRIMARY`/`MOBILE_OVERFLOW`/`DEEP_ROOTS`/`HIDDEN_FALLBACKS`/`NavPath` for App routes, rail, mobile bar, palette, breadcrumb; `nav.test.ts` asserts coverage |
| `src/i18n/` + `src/locales/{en,zh}.json` | react-i18next zh/en — user-facing copy via `t()` and `labelKey`/`subKey` in `src/lib/nav.ts`; no hardcoded copy in pages |
| `vite.config.ts` | Alias `@` + 26 proxy prefixes (**authoritative prefix list** — mirrors `F:/InferenceAndTrain/web/vite.config.ts`) + `test:{jsdom,globals,include}` |
| `openapi.yaml` + `public/openapi.yaml` + `src/types/openapi.d.ts` | OpenAPI 3.1.0 — **never edit**; `pnpm sync:openapi` copies `F:/InferenceAndTrain/docs/openapi.yaml` → root → `public/` and regens types |
| `frontend-contract.md` / `frontend-quickstart.md` | Semantics & runbook (state machines, error envelope, SSE/upload flows; staging vs local vs mock) |
| `nginx.conf` / `Dockerfile` / `docker-compose.yml` | Prod SPA fallback + regex proxy 26 prefixes `(?:/|$)` → `${BACKEND_UPSTREAM}` (default `backend:3000`, runtime-resolved via `resolver`; `Accept: text/html` → SPA like `bypassHtml`); `proxy_buffering off` for SSE; multi-stage `node:22→nginx:alpine` `4173:80`; healthcheck `GET /ready` via proxy |
| `scripts/` + `.token-baseline.json` | `scripts/sync-openapi.mjs` (backend→root→public copy + types regen; sha256 8-char drift check), `scripts/check-tokens.mjs` (token guard baseline), `scripts/check-docs.mjs` (doc freshness + relative-link guard) |
| `mock/` | **In-process backend mock** (`VITE_MOCK=true`, dev+preview) — full API surface, state machines, SSE gateway, seed data; never imported by `src/`; see `mock/README.md` |

Proxy 26 prefixes (authoritative list: `vite.config.ts` proxy block): `/auth`, `/orgs`, `/billing`, `/orders`, `/balances`, `/audit`, `/notifications`, `/api-keys`, `/webhooks`, `/health`, `/ready`, `/models`, `/deployments`, `/training`, `/eval`, `/datasets`, `/gpu`, `/sizing`, `/dispatch`, `/pool`, `/queue`, `/quantization`, `/v1`, `/observability`, `/artifacts`, `/hub-import` (20 SPA-like use `bypassHtml` → `/index.html`; nginx mirrors with `~ ^/(…)(?:/|$)` + `Accept: text/html`→index.html + `proxy_buffering off`/`proxy_cache off`).
