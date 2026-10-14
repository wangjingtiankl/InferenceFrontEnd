---
last-verified: 2026-10-14
verified-against: 2d52b24d9b035961dfcb818a83a44213f3d08c9f
agent-audience: context
paths-scope: backend
---

# Repository Guidelines

## Project Overview

Vite 6 + React 19 SPA console for **Togence** — LLM lifecycle: model hub-import/versioning/detection (ADR-0045: weights enter only as ModelScope links; the only uploads are LoRA adapters + datasets) → sizing & deploy planning → autoscaled deployments (cold-start aware) → gateway SSE inference (Playground) → datasets/training/eval. Backend is SaasKit control-plane (`F:/InferenceAndTrain`) with HttpOnly cookie auth + org-scoped APIs. Frontend is read-heavy, org-isolated, SSE-streaming.

## Development Commands

Package manager **pnpm** (lockfile v9). Node ≥22 (`node:22-alpine`). No `packageManager`/`engines` — use `corepack enable`.

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev                         # Vite :5173, /api + /health /ready → :3000
pnpm build                       # prebuild (check:tokens) + tsc --noEmit && vite build → dist/ (sourcemap generated; nginx serves 404 for *.map publicly)
pnpm preview                     # serve dist
pnpm typecheck                   # tsc --noEmit (CI gate)
pnpm check:tokens                # Paper×Clay×Sage guard vs .token-baseline.json
pnpm check:docs                  # doc freshness (verified-against staleness) + relative-link guard
pnpm lint                        # oxlint — correctness=error; react-strictness family warn (config .oxlintrc.json)
pnpm sync:openapi                # sync backend openapi.yaml → root (full, types source) + FILTERED public spec → public/openapi.yaml + public/openapi.json; regen src/types/openapi.d.ts
pnpm sync:openapi:check          # CI drift check — all 4 artifacts (sha256 8-char; public pair compared against regen'd filter output, exit 1)
pnpm gen:types                   # openapi-typescript openapi.yaml -o src/types/openapi.d.ts
npx vitest run                   # tests (no "test" script — run via npx)
pnpm verify                      # pre-push/RC gate: check:tokens + typecheck + lint + vitest + sync:openapi:check (needs ../InferenceAndTrain)
# Backend-less mode: set VITE_MOCK="true" in .env → mock/ serves the /api
# namespace (+ /health /ready) in-process (dev + preview); demo login test@example.com / Test1234! — see mock/README.md
```

**Env:** `cp .env.example .env` — `.env` is gitignored, `.env.example` is the source. `VITE_API_BASE=""` (API origin/base only — same-origin via the proxy; the transport appends `/api`; baked as a `docker build` `ARG`) + `VITE_MOCK` (`"true"` = in-process `mock/`; `"false"`/unset = real backend on :3000) + `VITE_DEMO` (`"true"` prefills mock demo creds on /login — never set on a real-backend build) + `SOURCE_COMMIT` (compose/build ARG → vite `__BUILD_ID__`: console footer + client-event reports). A cross-origin API base (e.g. prod `https://togence.com`) needs CORS + `Allow-Credentials` + `SameSite=None`. Every var and its scope: `docs/deploy.md` §5.

**Docker:** `docker compose up --build` → frontend `4173:80`, backend external via `BACKEND_UPSTREAM` (default `backend:3000`, resolved per request so the backend may start after the frontend; `host.docker.internal:3000` when the host runs `pnpm dev`). `docs/deploy.md` owns the topology and the two silent traps — `proxy_buffering off` (SSE stalls without it) and the shipped CSP (`script-src 'self'` requires `public/theme-init.js` to stay external; `connect-src 'self'` + `CSP_CONNECT_SRC` must list any cross-origin API or presigned-storage origin or uploads break) — **read it before editing `nginx.conf`/`docker-compose.yml`**, and mirror any new route prefix in both.

**Real backend (`VITE_MOCK=false`):** `pnpm dev` in `F:/InferenceAndTrain` (:3000). The four integration gotchas (PG publishes host **5434** — override `DATABASE_URL`; `session` cookie is `Secure`, so curl/scripts must send `Cookie: session=…` by hand; real uploads need MinIO + `STORAGE_S3_*`; never run the backend's test suite while its dev server is up) are catalogued in `docs/deploy.md` §7 — check there before debugging "login works, uploads fail".

**Verify (CI gate):** `pnpm verify` (check:tokens → tsc → oxlint → vitest → sync:openapi:check; the last leg needs the backend checkout at `../InferenceAndTrain`) + `pnpm build` + `curl http://localhost:5173/ready` (or `:3000/ready`).

**Browser verification:** `agent-browser` for visual checks. Attaching to the user's Chrome needs the full ws URL — `agent-browser connect ws://127.0.0.1:9222/devtools/browser/<id>`, `<id>` = line 2 of `DevToolsActivePort` (plain `--cdp`/`connect 9222` fails: `/json/*` is disabled; Chrome ≥144, enabled once via `chrome://inspect/#remote-debugging`, no restart). For `VITE_MOCK` runs, `agent-browser --session mock --open http://localhost:5199` starts an isolated headless instance — log in `test@example.com`/`Test1234!`, then inject the returned `session` cookie via `cookies set --curl`.

## Design Constraints

Tokens are single source of truth (`src/index.css` vars → `tailwind.config.js`). Enforced by `pnpm check:tokens` (baseline `.token-baseline.json`, `prebuild` fails if debt increases). Live surfaces use the `enterprise-*` ramp (`.light` remaps it — login/register follow theme too); the Paper×Clay×Sage aliases stay registered but have no `src/` consumers — see `DESIGN.md`.

- **No bare `rounded`** — forbidden (=4px). Use `rounded-control` (0.5rem), `rounded-card` (1rem), `rounded-row` (0.75rem), `rounded-pill`/`rounded-full` (9999px), or `rounded-md/lg/xl/2xl`. Guard: `bareRounded`.
- **No hard-coded `oklch(`** — never outside `src/index.css`. Use `bg-enterprise-*`/`text-enterprise-*`/`border-enterprise-*`. Guard: `oklch`.
- **No Tailwind default colors** — never `zinc-*`/`emerald-*`/`amber-*`/`red-*`/`blue-*`/`slate-*`/`gray-*` in `src/`. State colors via `stateBadge()`/`badge.tsx` only. Guard: `tailwind`.
- **No raw JSON in JSX** — never `JSON.stringify` in JSX; use `JsonViewer`/`CopyableId` + `unwrap` helpers. Guard: `jsonStringify` (baseline allows 1 in Playground).

## Architecture & Data Flow

```
Browser :5173 --(Vite proxy /api + /health /ready)--> Backend :3000 --(SaasKit control-plane)--> PG / S3 / GPU
         --(Bearer sk-* /api/v1/* via gatewayFetch)--> Gateway SSE
```

**Dual auth** (`frontend-contract.md §2`): control-plane `apiFetch` uses `credentials:"include"` + HttpOnly `session` cookie (all `/auth`, `/orgs`, `/models`, etc.); gateway `gatewayFetch` uses `Authorization: Bearer sk-*` on `/v1/*` with `credentials:"omit"` — `model` = deployment **name**, not id. Call-site paths stay unprefixed — `buildUrl` joins `VITE_API_BASE` + `/api` once (`/models` → `/api/models` on the wire); the only root-level endpoints are the `/health` `/ready` probes, which skip the prefix.

**State:** Zustand for auth/org (`src/stores/auth.ts`, `src/stores/org.ts`, `activeOrgId` in `localStorage[ACTIVE_ORG_KEY]`). `App.tsx:AuthGate` calls `refresh()` on mount (non-public paths); `Protected` guards → `/login`. Logout, definitive-401 session loss, and every login/register run `teardownSession()` (`src/lib/session.ts`) — clears QueryClient, org store, `togence:active-org`, gateway `sk-*` keys (sessionStorage `togence:api-key:{orgId}`, explicit-Save/create only, never on run), `togence:mpu:*`. All persisted keys are registered in `src/lib/storageKeys.ts` (tenant/prefs retention split + `migrateLegacyStorage` version seam). TanStack Query for server state (`retry:1`, `refetchOnWindowFocus:false`, `staleTime:3000`; client in `src/lib/queryClient.ts`) — never duplicate server state in Zustand.

**Org isolation:** Every org-scoped call injects `?orgId=activeOrgId` via `apiFetch(..., { orgId })` / `buildUrl`. Cross-org returns `404` not `403`. Never hardcode `orgId`. Page-URL `?orgId=` is owned by `OrgRouteGate` (`src/components/OrgRouteGate.tsx`, wraps `Layout`'s `Outlet`) — on navigation it validates the param against the membership list (`GET /orgs`), switches the store for a member deep link, and converges absent/non-member params to the active org (every protected URL carries shareable context). Never hand-write or read `?orgId=` in links/pages.

**Envelope peeling:** Backend wraps `{data:T}` or `{success,data:T}` (sometimes nested); `{models:T[]}`-style keyed payloads are the endpoint's own shape, not an envelope. `src/lib/transport.ts` owns the ONE transform `apiFetch` runs: `peelEnvelope` strips standard `data` layers only — no key-name guessing (a heuristic peeler silently drops siblings and lets a new backend key flip a fetcher's return type). Each endpoint's post-envelope wire type is declared at the `apiFetch<T>` generic and unwrapped explicitly in `src/lib/resources/*` (`{jobs:T[]}` → `.jobs`; multi-part `{job,progress,status}` returned whole).

**Key flows:** Hub import is the weights entry (`importFromHub` → `POST /hub-import/models` — the Models page's only create path, ADR-0045); presigned upload (`src/lib/upload.ts:uploadBlob` — Worker incremental sha256 → `init-upload` → `PUT` → `complete`; ≥`MULTIPART_THRESHOLD` uses `multipart/{init,sign-parts,list-parts,complete,abort}` with per-part retry + localStorage resume) now carries LoRA-adapter + dataset blobs → `POST /models/:id/versions {blobs, lineageType:'fine_tune', parentVersionId}` (adapter version inheriting the parent's detection, `ModelDetail`'s upload panel); the matching egress leg is tenant retrieval (`GET /artifacts/manifests/{modelId}/{versionId}/files` → per-blob 1h presigned GET, gh #198 — `src/lib/presign-download.ts` fetches to a Blob so `originalPath` survives as the real filename, surfaced by `model-detail/RetrievalDialog`), Sizing→Deploy (`DetectionResult` + `GET /gpu/catalog` → `POST /sizing/plan` → `POST /deployments` → poll `provisioning→ready`), SSE inference (`gatewayFetch` → `readSSE` `AsyncGenerator<SSEEvent>` — spec-level frames `{event,data,id?}` — with `503 cold_start`/`429` + `Retry-After`), polling via TanStack Query `refetchInterval` (interval constants in `src/lib/constants.ts`). See `frontend-contract.md §§7.1-7.4` for full sequences.

**State machines:** lifecycle enums, pollable/active/terminal sets and UI flow order live in `src/lib/states.ts` (pure leaf, no runtime imports) — pages, `src/types/api.ts` and `mock/db.ts` (type-only import) consume them; never re-declare a state set locally.

## Key Files & Directories

Full file/proxy-prefix index: see `docs/key-files.md` (reference, consult on demand). Quick orientation: core transport in `src/lib/api.ts` + `src/lib/transport.ts`; per-resource fetchers in `src/lib/resources/*`; state machines in `src/lib/states.ts`; the proxy surface is just `/api` + root probes `/health` `/ready` in `vite.config.ts` (mirrored in `nginx.conf`).

## Code Conventions

**TypeScript:** `strict` + `noUncheckedIndexedAccess` + `isolatedModules` (`ES2022`/`ESNext`/`bundler`, `@/*`→`src/*`, `jsx:react-jsx`). `src/vite-env.d.ts` types `VITE_API_BASE`. `cn()` in `src/lib/utils.ts` is `filter(Boolean).join(' ')` (no `clsx`/`tw-merge`).

**Naming:** Components `PascalCase`, hooks `use*`, stores `useAuth`/`useOrg`, constants `SCREAMING_SNAKE` (`DEPLOYMENT_POLL_MS`), nav/route metadata from `src/lib/nav.ts:ROUTE_MANIFEST` (the only hand-kept list — `NAV_ITEMS`/`NAV_GROUPS`/`MOBILE_PRIMARY`/`MOBILE_OVERFLOW`/`NavPath` are derived; `nav.test.ts` asserts mobile coverage).

**Errors:** `ApiError` (`{code:"domain.CODE",message}`, `status`, `retryAfter`) vs `GatewayApiError` (`{error:{type,code,retry_after}}`) in `src/lib/api.ts` — `parseError` branches on shape + `Retry-After` header. Display via `RouteErrorBoundary` per route (pathname-keyed, auto-resets on navigation; global `ErrorBoundary` in `main.tsx` covers Layout-level crashes) + per-page `code:message` + Retry (no `InlineError` export); render error strings via `formatApiError(e, fallback)` (ApiError → `code: message`, other Error → message) instead of inline ternaries. `429→retryAfter`, `503→cold_start` (Retry-After:5s per frontend-contract §4.3).

```ts
const model = await fetchModel(activeOrgId, modelId)   // from @/lib/resources/models
const res = await gatewayFetch('/v1/chat/completions', apiKey, { model: deployment.name, stream: true })
for await (const frame of readSSE(res)) { /* frame.data / frame.event */ }
```

**Async:** `async/await`; `readSSE` is `AsyncGenerator<SSEEvent>` (named `event:` surfaces; `[DONE]` filtered); poll via `useOrgQuery` `pollWhile` (C1 predicates from `src/lib/states.ts`) until terminal state, not fixed count.

**Routing:** `BrowserRouter` in `src/App.tsx` with public paths from `src/lib/publicLocale.ts` — `PUBLIC_PATHS=['/','/login','/register','/privacy','/terms','/docs']` plus `/en` variants (`/en/*` forces `en` via `LocaleGate`; URL-declared language is the hreflang/OG premise, `en/index.html` is the second HTML entry). Public-page language switch is a real navigation (`LanguageSwitch`/`PublicLink`); console language stays preference-driven. `withSuspense`+`RouteFallback` (every page element also wrapped in `RouteErrorBoundary`), `*`→in-console `NotFound` (keeps shell context). Index routes are generated from `ROUTE_MANIFEST` — add a page by adding a manifest entry + a `PAGES` key (tsc enforces the pair); detail routes (`*/:id`) stay handwritten. New API routes need no proxy work — everything under `/api` is already covered; a new page path must never collide with `/api`.

**Boundaries (verifiable):**
- Never edit `openapi.yaml`/`public/openapi.yaml`/`public/openapi.json`/`src/types/openapi.d.ts` — run `pnpm sync:openapi` (source `../InferenceAndTrain/docs/openapi.yaml` → root verbatim for types + types regen; the `public/` pair is the FILTERED public spec — `/api/v1/*` + probes only, bearerAuth-only — `/docs` fetches `openapi.json`); `pnpm sync:openapi:check` fails on drift.
- Never hardcode `orgId` — use `useOrg().activeOrgId` + `apiFetch(...,{orgId})`, or `useOrgQuery`/`useOrgMutation` (org injection built in).
- Never use bare `fetch` — use `apiFetch` (cookie) / `gatewayFetch` (Bearer `sk-*`).
- Never duplicate envelope unwrapping — `apiFetch` runs the only transport transform (`src/lib/transport.ts` `peelEnvelope`, standard `{data}` layers); endpoint-specific keyed shapes/URLs live in `src/lib/resources/*` (one documented dig per endpoint). Pages never hand-unwrap (`'x' in payload`) or inline resource URLs — they compose `useOrgQuery(resource.fetcher)`.
- Never re-declare resource state machines (unions/role sets/flows) — import from `src/lib/states.ts` (mock: type-only import; `mock/machines.ts` keeps its own 4-state advance flow).
- Never hand-write query-key arrays — keys are `[domain, orgId, ...leaf/params]` tuples built by `*Keys` factories in `src/lib/resources/*` (contract: `OrgQueryKey` in `src/lib/queries.ts`; orgId always at index 1). Invalidate via the same factories: `qc.invalidateQueries({ queryKey: xxxKeys.all(activeOrgId) })` covers the whole domain for that org; leaf factories give narrower prefixes. Non-org keys (e.g. `systemKeys.health`) stay plain `as const` tuples on raw `useQuery`.
- Never write raw storage-key literals — every `localStorage`/`sessionStorage` key is declared once in `src/lib/storageKeys.ts` (`SK` + `*Key` factories; `theme-init.js` duplicates `togence:theme` by necessity, CSP-forbidden from importing). Renaming a key or reshaping a value = bump `STORE_VERSION` + add a `migrateLegacyStorage()` branch. Retention split (pinned in `session.test.ts`): tenant keys (`activeOrg`, `api-key:*`, `mpu:*`) die at `teardownSession`; everything else survives account switch.
- No re-export barrels — icons import straight from `lucide-react`, `ui/`/`blueprint/` primitives from their own file (`@/components/blueprint/BlueprintShell`); don't add directory `index.ts` re-exports.
- Lint is `oxlint` (`pnpm lint`, `.oxlintrc.json`) — correctness fails the gate; `no-restricted-globals: fetch` statically enforces the apiFetch/gatewayFetch boundary. No formatter — `pnpm format` does not exist.
- File-size hygiene — `max-lines` 500 (oxlint warn, issue #37). Recorded exceptions: `src/types/openapi.d.ts` (generated by `pnpm gen:types`; the generator cannot emit split modules and the file must stay committed for `sync:openapi:check`).

## UX Conventions

- **List pages:** `BlueprintShell` + `PageHeader` (`titleKey`/`descriptionKey`, count `Badge` + primary `Button` in `actions`); collapsible create panel between header and list (auto-opens on empty list).
- **Async trio:** `ListSkeleton` while loading; `ListError` + `formatApiError(e, t('…'))` + `onRetry={refetch}` on failure; `EmptyState`/`ListEmpty` for confirmed-empty (filtered-empty uses `variant="filtered"` + `onClearFilters`).
- **No-org branch** (`!activeOrgId`): never hand-roll it — `useOrgGuard({ titleKey, descKey })` (`src/components/OrgGuard.tsx`) and render its `node` in place of the page body until `state === 'ready'`. The guard owns the predicate and the blocked states: `error` (orgs fetch failed with nothing cached) → `ListError` + `refresh()` retry; `missing` → `EmptyState` whose action calls `openOrgPicker()` — Layout's listener opens the header picker, or the create-org form when `orgs` is empty. Any other picker handoff calls `openOrgPicker()` (same module), never a raw `CustomEvent`. Never link select-org or back-nav to `/` (public landing); back-nav goes to the entity list (`/training`, `/eval`, …).
- **Detail pages:** breadcrumb + back link to the entity list, `DetailList` for metadata, `CopyableId` for ids, `stateBadge()`/`humanStateLabel` for state pills.
- **Actions:** `ConfirmDialog` for irreversible/billing/permission actions; `Label` + control + hint/error line for form rows; always `Button` (never raw `<button>`), `loading` prop for submits.

## Git Workflow & Boundaries

- **Branch:** `master` (no `main`). Conventional commits: `feat:`, `fix:`, `chore(checkpoint):`, `style(…):` — see `git log --oneline`.
- **Remotes:** `origin` → GitHub (`github.com/wangjingtiankl/InferenceFrontEnd`, private — `gh` works against it; issues/PRs land there); `codeup` → 阿里云 Codeup (`codeup.aliyun.com/…/IaaS/Frontend.git`).
- **No CI workflows** (`.github/workflows` absent) — deliberate, the pre-push hook IS the CI; declared in `afa-deviations.json` (keep it — audit tooling reads it). Closest CI gate: `pnpm verify` — enforced by `.githooks/pre-push`, auto-enabled on `pnpm install` via the `prepare` script (`scripts/install-hooks.mjs`; manual equivalent: `git config core.hooksPath .githooks`).
- **Backend boundary:** `F:/InferenceAndTrain` owns control-plane, `SaasKit` modules, and `openapi.yaml` source. Frontend owns only `F:/InferenceFrontEnd` + consumes `openapi.yaml` read-only.
- **Docs governance:** root docs carry `last-verified`/`verified-against` frontmatter — bump both on any substantive edit (`verified-against` = HEAD at edit time). `pnpm check:docs` flags stale stamps (>20 commits behind HEAD; error under `DOC_STRICT=1`) and broken relative links; its doc set is exactly top-level `*.md` + `docs/*.md` + `mock/*.md` (non-recursive, so `docs/archive/` is reference, not gate scope). Tool/session output (`.impeccable/`, `.workbuddy/`) is gitignored and is **not** repo documentation — don't force-add it (the one tracked exception is `.impeccable/critique/ignore.md`, the hand-maintained suppression list). `docs/` decision records and integration logs are point-in-time — keep a `status:` line in frontmatter, don't treat them as living specs; retired records live in `docs/archive/` (not stamp-checked).
- **Docs truth discipline (2026-10-13 ruling, shared across repos):** docs are agent-only prompt surface — every truth-surface doc (top-level `*.md`, living `docs/*.md` pages, `mock/README.md`) states ONLY what is true today: a fact appears once, in current form. When a fact changes, REWRITE the sentence — never keep old text behind strikethrough markup, never stack dated amendment clauses onto old text (struck text still primes wrong completions; each layer is a drift site). Provenance = a compact `(superseded YYYY-MM-DD: <ADR/issue/commit>)` marker; the change narrative lives in the decision record/issue, the old wording lives in git. Exempt by nature: point-in-time records (`status:` frontmatter — decision records, integration logs), `docs/archive/`, and generated artifacts (`openapi.yaml`, `public/openapi.*`, `src/types/openapi.d.ts` — already never-edit + `sync:openapi:check`-pinned). A real dual state ("X works until date D") states both as current reality — not preserved history. Mechanically checkable claims get pinned by a guard/test (`pnpm check:docs` covers stamps+links today), never trusted. Legacy struck blocks elsewhere: normalize on touch, never stack another layer — enforced by `pnpm check:docs`.
- **Ignored:** `node_modules`, `dist`, `.env`, `.env.local`, `*.log` (see `.gitignore`). Never commit `.env`.

## Testing & QA

`vitest 4.1.11` + `jsdom 30.0.1`; `vite.config.ts:test:{ environment:'jsdom', globals:true, include:['src/**/*.test.ts','src/**/*.test.tsx','mock/**/*.test.ts'] }` — **56 suites** match those globs, so enumerate them from the globs rather than naming files here (naming them goes stale on the next commit). Load-bearing by category: transport/envelope (`src/lib/transport.contract.test.ts`, mocks `fetch`), wire shapes vs console peelers (`mock/contract.test.ts`, harness `mock/testkit.ts`), SSE + cold-start + 429 (`mock/gateway.test.ts`), fake-clock state machines (`mock/machines.test.ts`), locale parity (`src/i18n/locale.test.ts` — also pins the two `index.html` head copies to `landing.hero.subtitle`), copy claims (`src/pages/sovereignty-claims.test.ts` — sovereignty wording must stay inside its key whitelist), landing glyph coverage (`src/pages/landing-serif-coverage.test.tsx` — zh hero 标题字形必须落在 326 字衬线子集内，解析 woff2 cmap), route/nav coverage (`src/lib/nav.test.ts`). No `test` script in `package.json` — run `npx vitest run`. No `setupFiles`, no `@testing-library/react`/`jest-dom`/`msw`, no coverage, no `e2e/`/Playwright, no `.github/workflows`.

```bash
npx vitest run                              # single run
npx vitest run src/lib/transport.contract.test.ts
pnpm typecheck && npx vitest run            # type + tests
```

Manual collection: `frontend-postman.json` (`{{baseUrl}}`/`{{orgId}}`/`{{apiKey}}`, 20 requests). Prime candidates for new tests: `src/lib/queries.ts` org-key/pollWhile mechanics, `src/lib/api.ts` error branching, `src/stores/auth.ts` session fallback.
