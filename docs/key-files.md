---
doc-type: reference-index
status: living — mirrors the codebase; update when files are added/renamed
paths-scope: frontend
last-verified: 2026-09-30
verified-against: d0f7ac4d012d07614488635e07e5ac77a0548929
---

# Key Files & Directories

Reference index for the frontend repo. Lifted out of `AGENTS.md` to keep the resident guide under size budget — consult on demand, not every session.

| Path | Purpose |
|------|---------|
| `src/main.tsx` | Entry — `installGlobalErrorReporters()` (window.onerror + unhandledrejection → beacon) + `QueryClientProvider` (client in `src/lib/queryClient.ts`) + `ErrorBoundary` + `ToastProvider` → `App` |
| `src/App.tsx` | Router — `BrowserRouter`, `AuthGate`, `Protected(Layout)`, index routes generated from `ROUTE_MANIFEST` (`PAGES: Record<NavPath>` enforces wiring), `PUBLIC_PATHS` + `withSuspense` (wraps every page in `RouteErrorBoundary` + `Suspense`) |
| `src/lib/api.ts` | **Core** — `ApiError`/`GatewayApiError` (carry `requestId`/`traceId` off `error.request_id` + `x-request-id`/`x-trace-id` response headers; 5xx/network failures auto-report via `lib/report`), `formatApiError`, `buildUrl`, `apiFetch`, `gatewayFetch`, `sseParseStream`/`readSSE` (spec-level event frames → `SSEEvent {event,data,id?}`) |
| `src/lib/report.ts` | Error beacon → `POST /observability/client-events` (unauthenticated by design — never `apiFetch`): `sendBeacon`→fetch-keepalive fallback, 60s window 20-cap + session 50-cap + (kind,message,path) dedup, field truncation, `VITE_MOCK` no-op, `crypto.randomUUID` event ids; `installGlobalErrorReporters` wires window handlers once |
| `src/lib/transport.ts` | Envelope peeling — `peelEnvelope` only (standard `{data}`/`{success,data}` layers; no key-name guessing — keyed shapes are dug in `src/lib/resources/*`) |
| `src/lib/resources/` | Thin per-resource modules owning URL+shape (`models`/`artifacts`/`deployments`/`sizing`/`gpu`/`training`/`datasets`/`evals`/`apiKeys`/`billing`/`contracts`/`acquisition`/`invoices`/`members`/`catalog`/`hubImport`/`observability`/`quantization`/`notifications`/`announcements`/`system` — enumerate from the directory, not from this row); React-free fetchers + cache-key builders — pages compose `useOrgQuery(resource.fetcher)` |
| `src/lib/queries.ts` | Org-scoped query module — `useOrgQuery`/`useOrgMutation`; owns queryKey+orgId injection, poll-until-terminal, error formatting |
| `src/lib/queryClient.ts` | TanStack `QueryClient` singleton (`retry:1`, `refetchOnWindowFocus:false`, `staleTime:3000`) — module-level so teardown can clear it |
| `src/lib/storageKeys.ts` | `SK` registry — every persisted browser key (fixed + param factories), tenant/prefs retention split, `v0→v1` `migrateLegacyStorage()` boot hook |
| `src/lib/session.ts` | `teardownSession()` — wipes org store, active-org pointer, `sk-*` keys (`togence:api-key:*` in session/localStorage), `togence:mpu:*`, query cache; called on logout / definitive 401 / every login+register |
| `src/lib/states.ts` | Resource state machines — enums, pollable/terminal sets, flow order; single source for pages + mock |
| `src/lib/upload.ts` | Upload pipeline — `uploadBlob(file, orgId, {signal,onProgress})`: Worker sha256 (`hash.worker.ts`→`hash.ts` incremental 64 MiB slices) → single presigned PUT < `MULTIPART_THRESHOLD`, S3 multipart ≥ (batched sign-parts, 4-way part pool, localStorage resume `togence:mpu:{sha256}`); `UploadError` codes `FILE_TOO_LARGE`/`UPLOAD_FAILED` |
| `src/lib/constants.ts` | `ACTIVE_ORG_KEY`, polling intervals `DEPLOYMENT_POLL_MS`/`TRAINING_POLL_MS`/`EVAL_POLL_MS` (values live here — single source; consumed via `useOrgQuery` `pollWhile`) |
| `src/stores/auth.ts` | Session hydration (`/auth/me`, digs `{user}` after the standard envelope peel) |
| `src/stores/org.ts` | Org list, `ACTIVE_ORG_KEY` persistence, `createOrg` slugify (digs `{orgs}`/`{org}` after the standard envelope peel) |
| `src/types/api.ts` | Wire contracts: generated-type aliases where the spec matches + hand-written where it doesn't (per-type divergence comments; DetectionResult 14 families, eval union refinements, framework shapes) — state unions imported/re-exported from `src/lib/states.ts` |
| `src/pages/` | 23 page modules wired in `src/App.tsx`'s `PAGES` map — **enumerate them from `App.tsx`, not from this row** (the map is the authority; tsc enforces the manifest↔`PAGES` pairing). Grouping: `Landing`, `Login`/`Register`, `legal.tsx` (the public `PrivacyPage`/`TermsPage`), `Dashboard`, `Models`/`ModelDetail`, `Datasets`, `Training`/`TrainingDetail`, `Eval`/`EvalDetail`, `Deployments`/`DeploymentDetail`, `Playground`, `Catalog`, `ApiKeys`, `Billing`, `Notifications` (the hub's in-app inbox — renders each notice's `data.actionUrl` as a link), `Contracts`, `Observability`, `OrgMembers`, `NotFound` (quantization UI lives in `src/components/QuantizePanel.tsx`, reached via `/training?tab=quantize`; `AdminAnnouncements` is a handwritten `admin/announcements` route — operator surface, deliberately absent from `ROUTE_MANIFEST`); page-local splits: `src/pages/billing/` `src/pages/deployments/` `src/pages/playground/` `src/pages/training/` hold each page's extracted hooks + views — the flat entry files keep the named exports `App.tsx` lazy-imports |
| `src/components/` | `Layout.tsx` (header+rail+drawer, org switcher, user menu, collapsible nav groups, notification bell → `/notifications` with `unreadTotal` badge, pinned announcement banner under the header — dismissal keyed by announcement id), `HealthProbe.tsx` (`GET /ready` 30s), `GpuSelectCards` (deploy GPU picker), `ServerlessEstimatePanel`, `QuantizePanel`, `JsonViewer`, `CopyableId`, `ui/` + `blueprint/` primitives (`DropdownMenu`, `UsageMeter`, `ListRow`, …) |
| `src/lib/nav.ts` | **Route manifest** — `ROUTE_MANIFEST` is the only hand-kept route/nav list (to/labelKey/subKey/keywords + group/mobile); derives `NAV_ITEMS`/`NAV_GROUPS`/`MOBILE_PRIMARY`/`MOBILE_OVERFLOW`/`NavPath` for App routes, rail, mobile bar, palette; `nav.test.ts` asserts coverage |
| `src/i18n/` + `src/locales/{en,zh}.json` | react-i18next zh/en — user-facing copy via `t()` and `labelKey`/`subKey` in `src/lib/nav.ts`; no hardcoded copy in pages |
| `vite.config.ts` | Alias `@` + 30 proxy prefixes (**authoritative prefix list** in this repo's own proxy block) + `test:{jsdom,globals,include}` |
| `openapi.yaml` + `public/openapi.yaml` + `src/types/openapi.d.ts` | OpenAPI 3.1.0 — **never edit**; `pnpm sync:openapi` copies `F:/InferenceAndTrain/docs/openapi.yaml` → root → `public/` and regens types |
| `frontend-contract.md` / `frontend-quickstart.md` | Semantics & runbook (state machines, error envelope, SSE/upload flows; prod vs local vs mock) |
| `docs/landing-copy.md` | 落地页文案的编辑规则（每段一主张 / 主张挂实证 / 同一主张只出现两次）+ 押金门控赠送（首充匹配 + 邀请裂变，ADR-0042）声明的口径来源与写作约束 |
| `nginx.conf` / `Dockerfile` / `docker-compose.yml` | Prod SPA fallback + regex proxy 30 prefixes `(?:/|$)` → `${BACKEND_UPSTREAM}` (default `backend:3000`, runtime-resolved via `resolver`; `Accept: text/html` → SPA like `bypassHtml`); `proxy_buffering off` for SSE; server-level security headers (CSP/`X-Content-Type-Options`/`Referrer-Policy`/`Permissions-Policy`/`X-Frame-Options`, `CSP_CONNECT_SRC` extends `connect-src`); `*.map` → 404 publicly; multi-stage `node:22→nginx:alpine` `4173:80`; healthcheck `GET /ready` via proxy |
| `scripts/` + `.token-baseline.json` | `scripts/sync-openapi.mjs` (backend→root→public copy + types regen; sha256 8-char drift check), `scripts/check-tokens.mjs` (token guard baseline), `scripts/check-docs.mjs` (doc freshness + relative-link guard) |
| `mock/` | **In-process backend mock** (`VITE_MOCK=true`, dev+preview) — full API surface, state machines, SSE gateway, seed data; never imported by `src/`; see `mock/README.md` |

Proxy 30 prefixes (authoritative list: the `vite.config.ts` proxy block; `nginx.conf` mirrors the same set): `/auth`, `/orgs`, `/billing`, `/orders`, `/balances`, `/acquisition`, `/audit`, `/notifications`, `/api-keys`, `/webhooks`, `/health`, `/ready`, `/models`, `/deployments`, `/training`, `/eval`, `/datasets`, `/gpu`, `/sizing`, `/dispatch`, `/pool`, `/queue`, `/quantization`, `/v1`, `/observability`, `/artifacts`, `/hub-import`, `/catalog`, `/announcements`, `/admin` (25 SPA-like use `bypassHtml` → `/index.html`; the 5 without it are `/auth`, `/audit`, `/webhooks`, `/health`, `/ready`; nginx mirrors with `~ ^/(…)(?:/|$)` + `Accept: text/html`→index.html + `proxy_buffering off`/`proxy_cache off`).
