---
last-verified: 2026-10-24
verified-against: cace308661715028e15fdc6176d86a6dbd428137
agent-audience: context
---

# Repository Guidelines

## Project Overview

Vite 6 + React 19 + TypeScript SPA console for **Togence** — LLM lifecycle: model hub-import/versioning/detection → reserved deploy declaration & purchase → autoscaled deployments (cold-start aware) → gateway SSE inference (Playground) → datasets/training/eval. Read-heavy, org-isolated, SSE-streaming.

The backend is the SaasKit control-plane at `F:/InferenceAndTrain` (HttpOnly cookie auth, org-scoped APIs). This repo owns the console only, consumes the backend's `openapi.yaml` read-only, and never edits the backend.

## Architecture & Data Flow

```
Browser :5173 ──(vite proxy /api + /health + /ready)──> Backend :3000 ──> PG / S3 / GPU
   │                                                        (apiFetch, cookie session)
   └──(gatewayFetch, Bearer <apiKey>, credentials:omit)──> Gateway /v1/*  ── SSE ──> Playground
```

- **Dual auth** — control-plane `apiFetch` (`src/lib/api.ts`) always sends `credentials:"include"` with the HttpOnly `session` cookie; gateway `gatewayFetch` sends `Authorization: Bearer <apiKey>` with `credentials:"omit"` on `/v1/*` (POST only; the `sk-` prefix is a convention, not validated). `model` = deployment **name**, not id. A 401 triggers exactly one single-flight `POST /auth/refresh` + one replay (auth endpoints exempt).
- **One URL join** — call sites pass unprefixed paths (`/models`); `buildUrl` prepends `VITE_API_BASE + "/api"` by plain concat, rejects absolute/protocol-relative paths, and exempts only the root probes `/health` `/ready`. It **refuses** a caller-supplied `/api` prefix with a loud throw (boundary-exact `(\/|$)` — the `-` in the legitimate `/api-keys` resource must not trip it).
- **Envelope invariant** — `peelEnvelope` (`src/lib/transport.ts`) is the only transform `apiFetch` runs: it strips layers keyed by the literal `data` property, max 4 deep, and stops on missing key / `undefined` / `null` / self-reference. It stops AT the envelope: once a `{success,data}` layer has been consumed, nothing below it is peeled — a domain field named `data` (`Notification.data`) survives, while the legacy bare `{data}` form still peels. A heuristic peeler silently drops siblings (`{job,progress}` → `job`) and lets a new backend sibling flip a fetcher's return type. Endpoint-specific keyed shapes are dug once in `src/lib/resources/*` (`{jobs:T[]}` → `.jobs`; multi-part payloads returned whole). `gatewayFetch` and `src/lib/presign-download.ts` deliberately bypass peeling.
- **Org scoping** — every org-scoped call injects `?orgId=` through `apiFetch(..., { orgId })` / `useOrgQuery` (the `members` resource is the exception: orgId rides the path). Cross-org returns `404`, never `403`. The page-URL `?orgId=` is owned solely by `OrgRouteGate` — never hand-write it in a link or page.
- **State** — TanStack Query owns query-cache state (`src/lib/queryClient.ts`: `retry: 1`, `staleTime: 3000`, `refetchOnWindowFocus: false`; only `src/pages/Contracts.tsx` opts back into focus refetch). Zustand (`src/stores/`) holds session/tenant context only: auth user, org list + activeOrgId, locale. Do not cache server data in Zustand.
- **Session teardown** — logout, a definitive 401, and every session-establishing call (phone login/register) `teardownSession()` (`src/lib/session.ts`): clears the QueryClient, the org store, `togence:active-org`, and every tenant key (`togence:api-key:*`, `togence:mpu:*`) in both storage backends. The caller owns clearing `useAuth.user`.
- **Key flows** — presigned upload (`src/lib/upload.ts`: worker sha256 → init → PUT → complete; ≥`MULTIPART_THRESHOLD` switches to multipart with localStorage resume) → `POST /models/:id/versions {blobs,lineageType:'fine_tune',parentVersionId}`; egress via per-blob presigned GET (`src/lib/presign-download.ts`, streamed to a Blob so the real filename survives); inference via `gatewayFetch` + `readSSE` (AsyncGenerator, `[DONE]` filtered) with 503 cold-start and 429 `Retry-After` handled by `src/lib/request-policy.ts` (cold start = hold, then **exactly one** retry); polling via `useOrgQuery` `pollWhile` until a terminal state from `src/lib/states.ts`.
- **Errors** — `ApiError` vs `GatewayApiError`, classified by one `classifyErrorBody`; display with `formatApiError(e, fallback)` (`ApiError` → `code: message`), never inline ternaries. `Retry-After` is parsed in exactly one place (`parseRetryAfter`).

### Product surfaces — the rules that are not obvious from the code

- **Reserved endpoints hide the machine (ADR-0052)** — the buyer declares the model, version and three usage numbers (speed, context, peak concurrency) to `POST /deployments/reserved/quote`; the platform answers **always 200** with a body discriminated on `sellable` (sellable → opaque `handle` + priced `echo` + four all-inclusive tiers; unsellable → named `reasons[]` + one-click `alternatives[]`). The purchase body carries **only** the `handle` (+ duration, name, projectId) — no `plan`, no GPU type/count, no `idempotencyKey`; the handle IS the key, so a replay returns the original deployment without a second debit. Payment is the bring-up: the backend starts the deployment inside the purchase, so the console issues exactly ONE request (no second start call). Signed-in CTA deep link is `/deployments?new=1` (one-shot verb, stripped from the URL once the wizard opens). The refusal vocabulary on the wire is exactly two codes (`no_measurement` | `over_limit`); finer diagnosis stays in `detail`.
- **An empty menu is a refusal and quotes nothing** — `GET /deployments/reserved/options` answers an empty matrix with the platform's own refusal packet, so `src/pages/deployments/StepReservedDeclaration.tsx` renders the platform's verdict and composes no counterfactual of its own. An empty menu means no rung was chosen, so `src/pages/deployments/useReservedPath.ts` sends **no quote** — the packet IS the answer.
- **The eval face is a promise and a price, never the machine** — a tenant's `EvalRun` carries no card, card-seconds or price basis: a leg summary is `{leg, versionId, avgScore, passRate, passedCount, totalCount, chargedCny}` and `run.quote` is the white-labelled `{priceCents, chargedOn, tier, samples, expectedWallSeconds}`. **One fee slot**: `chargedCny` is what the customer was charged (run level, leg level, billing row). The measured cost, the rate and the words 「档位」/「实测」 never reach the console. A failed run that had already drawn is visible: `GET /eval/runs/:id` carries `settledLegs`, `GET /billing/eval/charges` carries the run with `id: null` + `partiallyCharged: true` (`src/lib/evalCharge.ts` owns the marker predicate).
- **The billing face names no machine** — a tenant's price is the quote for its own declaration; the published band table is retired (`GET /deployments/reserved/packages` is not mounted — the mock answers "no mock route"). The inference billing line carries no card either (`gpuType`/`gpuCount` are gone from `GET /billing/inference/lines`). What stays is the operator card-hour ledger (band rows are operator-only, ADR-0041).
- **The training face names no machine** — the tenant declares the JOB (base version, dataset, method, hyperparameters) and the platform declares the MACHINE. The submit body carries **no `gpuType`, no `gpuCount`**, and the job entity, list, detail and progress read publish no card. The console has **no GPU catalog client** any more (`GET /gpu/catalog` has no console consumer). The cost preview is ONE number: `POST /billing/training/estimate {modelSizeB,datasetRows,method,epochs}` → `{estimate:{priceCents,confidence}}`, `lora|qlora` only. The estimate prices a row-count heuristic; the locked quote prices the dataset's measured tokens — they are not the same number.
- **The public face declares a workload; the platform publishes the price** — the landing price table, `/calculator` and the hero all read the same generated rate card `src/lib/publicRateCard.generated.ts`, written by the backend's `F:/InferenceAndTrain/scripts/public-rate-card.ts` from the platform's own pricing, so they cannot diverge. A price change is a backend change plus a regeneration; `pnpm check:public-rate-card` fails on drift (byte-exact text comparison). The published shape names no band, card count, card type, provider, rate or window; price classes are opaque (`c1…c8`). A workload outside the published envelope gets **no number** (「按需报价」) — never a guess. The published price is a **floor** (起); the console quote is the commitment. `/calculator` stays pure front-end (session probe + anonymous funnel beacon only).
- **The audit trail is a read, not a write** — `GET /audit/entries` (`src/lib/resources/audit.ts`, page `src/pages/Audit.tsx`) is the only audit consumer: the console never records an entry itself, and the mock's audit route is **read-only** (no mutation-audit write) — the seed IS the ledger there. Three wire facts the page must not re-derive: `action` matches exactly OR as a `family.*` prefix (the backend LIKE-matches `family.%`); `total` counts the rows **that still satisfy the cursor**, so it shrinks page by page and only the first page's number is a total; `id` is the keyset cursor (desc = `id < cursor`). Entries are newest-first. The route is member-visible — a cross-org read is 404, never 403 and never an empty ledger. The `details` blob is free-form, so it renders through `JsonViewer` — never as raw JSON in JSX.
- **Confirmation is tiered by blast radius** — `src/components/ui/confirm-dialog.tsx` has two tiers and no third: **tier 2** (the default) = a modal, the resource's identity and the consequence; **tier 3** = the modal PLUS a token the operator must TYPE (`requirePhrase`, `CONFIRM_TOKEN`), which gates the confirm button **and** the Enter shortcut and resets every time the dialog opens (during the render that opens it — a passive effect would commit one frame with the old token). An **empty** token fails closed, so a mis-wired caller cannot degrade tier 3 into tier 2. Tier 3 is reserved for what cannot be undone (revoking an API key breaks live traffic; cancelling a training job burns the compute it already spent). There is deliberately **no tier 1** (one-click + undo toast): the backend exposes no restore/undo route and the Toast primitive has no action slot, so an undo the platform cannot perform would be a lie. `variant="default"` is for actions that are not destructive (a renewal is a purchase) and wears no danger colours — the colours follow `variant`, never the friction.

## Key Directories

| Path | Purpose |
|---|---|
| `src/lib/` | React-free logic: transport, state machines, key registries, pure calculators — plus the two React hooks `use-count-up.ts` / `use-open-on.ts` — 35 modules + 20 test files |
| `src/lib/resources/` | One module per API domain — `*Keys` factories + fetchers that dig their own shape — 20 modules + 6 test files (17 of 20 export a key factory) |
|`src/pages/`|Route components + page-local subcomponents/hooks — 28 page modules, 21 top-level tests, 77 files in subdirs (`landing/`, `billing/`, `deployments/`, `playground/`, `training/`, `model-detail/`, …)|
| `src/components/` | App chrome + shared components (24 modules); `ui/` = 14 design-system primitives, `blueprint/` = Paper-Blueprint shells, `layout/`, `charts/`, `closedLoop/` = the landing hero's closed-loop figure (5 modules) |
| `src/stores/` | `useAuth`, `useOrg`, `useLocale` (3 stores + 2 tests) |
| `src/i18n/` + `src/locales/` | i18next bootstrap/config; `src/locales/zh.json` + `src/locales/en.json` — 35 top-level namespaces each, key sets identical |
| `src/types/` | Hand-written `src/types/api.ts`; `src/types/openapi.d.ts` is GENERATED — never edit |
| `src/test/testkit.tsx` | Repo `renderHook`/`flush`/`seedOrg` harness (no @testing-library) |
| `mock/` | In-process backend for the `/api` namespace, wired by a Vite plugin (never imported by `src/`, except `mock/testkit.ts` importing `peelEnvelope`) |
| `scripts/` | `check-tokens.mjs`, `check-docs.mjs`, `sync-openapi.mjs`, `install-hooks.mjs` |
| `en/` | Second HTML entry for the English public pages (a real build input) |
| `demo/` | Committed standalone sub-project (own lockfile, Remotion/Playwright demo video) — outside the root build and `pnpm verify` |
| `iso-gpu/`, `.impeccable/` | Gitignored local scratch (figure tooling, design-tool output) — not part of the build |

## Development Commands

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev                     # Vite :5173, proxies /api + /health + /ready → :3000
pnpm build                   # prebuild (check:tokens) + tsc --noEmit + vite build → dist/
pnpm typecheck               # tsc --noEmit (src/) + tsconfig.node.json (mock/ + vite.config.ts + the src files mock imports)
pnpm lint                    # oxlint (correctness = error)
pnpm check:tokens            # design-token debt ratchet vs .token-baseline.json
pnpm check:docs              # doc stamps + links + strike-text ban (NOT in verify — run it when editing docs)
pnpm check:public-rate-card  # the public rate card matches the backend's prices (needs ../InferenceAndTrain)
pnpm check:gpu-bands         # the operator band ledger matches the backend's band rates (needs ../InferenceAndTrain)
pnpm sync:openapi            # backend openapi.yaml → root + filtered public pair + regen types
pnpm sync:openapi:check      # sha8 drift check on all 4 artifacts (needs ../InferenceAndTrain)
npx vitest run               # tests — there is NO `test` script
npx vitest run src/lib/transport.contract.test.ts
pnpm verify                  # THE gate: check:tokens → typecheck → lint → vitest → sync:openapi:check → check:public-rate-card → check:gpu-bands
docker compose up --build    # frontend :4173 → nginx → external backend
```

There is no `format` script and no formatter configured. `pnpm check:docs` is deliberately outside `pnpm verify` — run it yourself after editing any `.md`.

## Code Conventions & Common Patterns

**TypeScript** — `strict` + `noUncheckedIndexedAccess` + `isolatedModules`, `target ES2022`, `jsx: react-jsx`, `moduleResolution bundler`, alias `@/*` → `src/*`. Naming: components `PascalCase`, hooks `use*`, constants `SCREAMING_SNAKE`. `cn()` in `src/lib/utils.ts` is `filter(Boolean).join(' ')` — no clsx/tw-merge. Async is `async/await`; no raw callback chains.

**Single-owner leaves — never re-declare locally:**

| Module | Owns |
|---|---|
| `src/lib/states.ts` | Wire state unions, pollable/active/terminal sets, predicates, UI flow order. Pure leaf, type-only imports (mock may `import type` and stay runtime-decoupled) |
| `src/lib/storageKeys.ts` | Every `localStorage`/`sessionStorage` key, `STORE_VERSION` + `migrateLegacyStorage()`. Raw key literals are a lint-level bug (`public/theme-init.js` is the one deliberate exception — it cannot import) |
| `src/lib/nav.ts` | `ROUTE_MANIFEST` — the only hand-kept route list (15 entries); `NAV_ITEMS`/`NAV_GROUPS`/`MOBILE_*` are derived |
| `src/lib/constants.ts` | Poll intervals, upload limits; `ACTIVE_ORG_KEY` re-exports `SK.activeOrg` (registry owns the literal) |
| `src/lib/publicLocale.ts` | `PUBLIC_PATHS` (`/`, `/login`, `/register`, `/privacy`, `/terms`, `/docs`, `/calculator`) + `/en` variants |
| `src/lib/error-taxonomy.ts` | One home for error meaning (`classifyCode`, `explainError`), matched on the code leaf only |
| `src/lib/unwrap.ts` | View formatting only — explicitly NOT envelope peeling |

**Boundaries (mechanically enforced):**

- Never bare `fetch` — `.oxlintrc.json` sets `no-restricted-globals: fetch` to **error** (exemptions: `src/lib/api.ts`, `src/lib/report.ts`, `src/lib/presign-download.ts`, `src/pages/Docs.tsx`, `src/pages/docs/spec.ts`, `mock/**`, `demo/**`, `src/test/**`, `**/*.test.ts(x)`). `fetch` is the only restricted global.
- Never hand-write query-key arrays — keys are `[domain, orgId, leaf, ...]` from the `*Keys` factories; `orgId` at index 1; invalidate via `xxxKeys.all(activeOrgId)`.
- Never hand-write `?orgId=` in links/pages; never hardcode an orgId.
- Never re-declare a state set, never duplicate envelope unwrapping, never add directory-level re-export barrels (one documented exception: `src/components/ui/list-row.tsx`).
- Never edit `openapi.yaml`, `public/openapi.yaml`, `public/openapi.json`, `src/types/openapi.d.ts` — run `pnpm sync:openapi`; drift fails the gate. The backend's spec is the source of truth; the root copy is a verbatim mirror.
- File size: `max-lines: 500` (oxlint **warn**, not error). Current overflows: `mock/rows.ts` (611 — the mock's one schema module; splitting it would fragment every handler's row types), `src/pages/Calculator.tsx` (531), `src/components/closedLoop/render.ts` (592 — the landing closed-loop figure's per-frame renderer; the frames are one state machine, splitting them would scatter one draw order across files) and `src/components/ClosedLoopFigure.tsx` (504 — the figure's DOM contract + mount/unmount). `src/types/openapi.d.ts` is ignored by the linter.
- Known parallel list: `src/components/AuthSplitLayout.tsx` keeps its own deployment-state set for animation timing — do not "fix" it without a reason.

**Design tokens** — the source of truth is `src/index.css` (CSS custom properties; `src/styles/{fonts,motion,late}.css` add more; import order in `src/main.tsx` **is** the cascade order). `tailwind.config.js` maps tokens to utilities. `pnpm check:tokens` enforces 5 categories against a never-increasing baseline (`.token-baseline.json`) over `src/**/*.ts(x)` only — CSS is never scanned, and the generated `src/types/openapi.d.ts` is skipped (the backend spec owns it; the linter ignores it too):

| Guard | Rule |
|---|---|
| `bareRounded` | No bare `rounded` (DEFAULT = 10px). Use `rounded-control` (8px) / `rounded-card` (16px) / `rounded-row` (12px) / `rounded-pill`/`rounded-full` |
| `oklch` | No hard-coded `oklch(` in TS/TSX; use `bg-enterprise-*` / `text-enterprise-*` / `border-enterprise-*` |
| `tailwind` | No default palette (`zinc-*`, `emerald-*`, `red-*`, …). State colors only via `stateBadge()` / `src/components/ui/badge.tsx` |
| `jsonStringify` | No raw JSON in JSX — use `JsonViewer` / `CopyableId` / `unwrap` helpers |
| `hex` | No raw `#rrggbb` literals in TS/TSX — they ignore theme remap and contrast tooling. A hit must look like a **colour**, not prose: a quote/`[`-adjacent token (`'#fff'`, `bg-[#123]`) always counts; a bare token needs 6/8 digits, or 3/4 digits containing a letter — so `gh #199` and `querySelector('#adapter-base')` are not colours |

The baseline only ratchets up: `--update-baseline` is honoured on the FAIL branch, so a count that went **down** never lowers the baseline (delete `.token-baseline.json` or hand-edit to lower it).

**Routing** — every page is `lazy(...)`; `PAGES: Record<NavPath, …>` makes `tsc` fail if a manifest entry has no page. Index routes are generated from `ROUTE_MANIFEST`; detail routes (`*/:id`) stay handwritten. `withSuspense` wraps each element in `RouteErrorBoundary` OUTSIDE `Suspense` so lazy-chunk load failures are caught per route. `*` → in-console `NotFound`. Public-page language switch is real navigation (`/en/*` is the hreflang/OG premise); console language is preference-driven.

**UX** — list pages: `BlueprintShell` + `PageHeader` (`titleKey`/`descriptionKey`, count `Badge` + primary `Button` in `actions`) + collapsible create panel. Async trio: `ListSkeleton` → `ListError` (`formatApiError` + `onRetry={refetch}`) → `EmptyState`/`ListEmpty` (`variant="filtered"` + `onClearFilters` for filtered-empty). The no-org branch is never hand-rolled — `useOrgGuard({titleKey, descKey})` + `openOrgPicker()` from `src/components/OrgGuard.tsx`. Detail pages: breadcrumb back-link to the entity list, `DetailList`, `CopyableId`. Destructive/billing/permission actions go through `ConfirmDialog`; always `Button`, never a raw `<button>`.

**i18n** — one key per surface namespace (`landing.*`, `billing.*`, `training.*`, …); a count is interpolated inside a single key via `{{count}}` (only `calculator.cardsUnit_*` uses i18next plural suffixes). zh and en must keep identical key sets and no empty values.

## Important Files

- **Entry** — `src/main.tsx` (`installGlobalErrorReporters()` → `ErrorBoundary` → `QueryClientProvider` → `ToastProvider` → `<App/>`; CSS import order is the cascade order), `src/App.tsx` (router, gates, generated routes, 14-key `PAGES`).
- **Config** — `vite.config.ts` (plugins, alias, dev proxy, two HTML entries, the vitest block), `tsconfig.json` (src/) + `tsconfig.node.json` (mock/ + vite.config.ts + configs; the second `pnpm typecheck` project — transitive `@/*` imports resolve via its own `paths`, DOM lib + `vite/client` types are granted so mock's src imports typecheck), `.oxlintrc.json`, `tailwind.config.js`, `postcss.config.js`, `nginx.conf`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `.token-baseline.json`, `.githooks/pre-push`.
- **Docs** — `frontend-contract.md` (console-side wire semantics, error catalog, state machines, flow sequences; the backend copy `F:/InferenceAndTrain/docs/api-contract.md` is normative for the wire), `docs/deploy.md` (runbook, env scope, real-backend gotchas — read before editing `nginx.conf`), `docs/key-files.md` (a **partial** reference index — it deliberately lists the `src/lib/resources/` and `src/pages/` inventories as "enumerate the directory, not this row", so trust the filesystem over the row), `DESIGN.md` (token mirror of `src/index.css`), `GLOSSARY.md` (product vocabulary), `PRODUCT.md`, `README.md`, `mock/README.md`. ADRs live in the backend repo's `docs/adr` (ADR-0052 is the one the reserved/billing/eval/training/public faces above rest on).
- **Env** — build-time: `VITE_API_BASE`, `VITE_MOCK`, `VITE_AUTH_CLOSED`, `SOURCE_COMMIT` (→ `__BUILD_ID__`); runtime (nginx/compose only): `BACKEND_UPSTREAM`, `CSP_CONNECT_SRC`. `.env` is gitignored; `.env.example` is the source.
- **Edge contract** — `src/edge-contract.test.ts` locks the nginx ↔ vite-proxy contract: the API location proxies exactly `api|health|ready`, the dev proxy's keys are **boundary-anchored** (a bare `'/api'` key is a `startsWith` prefix in Vite and would swallow the console's own `/api-keys` page) and no page path is swallowed by one, `index.html` and the SPA fallback are `no-cache`, `/assets/` is `public, max-age=31536000, immutable` and `=404`, and `immutable` may appear only under `/assets/`. Change `nginx.conf`, `vite.config.ts` and this suite together.

## Runtime/Tooling Preferences

- **pnpm** (lockfile v9), Node ≥22 (`node:22-alpine` in `Dockerfile`; `.agent/mise.toml` pins node 22 / pnpm 11). No `packageManager`/`engines` fields — use `corepack enable`. `pnpm-workspace.yaml` holds pnpm policy only (`allowBuilds.esbuild`, `undici` override); it has **no** workspace packages.
- **oxlint only** — no ESLint config, no Prettier, no Biome. Correctness = error; the react-strictness family and `max-lines` = warn.
- **No CI** — `.github/` is deliberately absent; `.githooks/pre-push` runs `pnpm verify` and IS the gate. Auto-installed by the `prepare` script; manual equivalent `git config core.hooksPath .githooks`.
- **Backend checkout path** — `pnpm sync:openapi` reads `../InferenceAndTrain/docs/openapi.yaml`; override the checkout with `BACKEND_ROOT=<path>`.
- **Offline caveat** — `pnpm sync:openapi` regenerates types via `npx openapi-typescript`, which is **not** a devDependency; a network-less run cannot regenerate `src/types/openapi.d.ts`.
- **Docs are agent prompt surface** — root `*.md` + `docs/*.md` + `mock/*.md` carry `last-verified`/`verified-against` frontmatter (bump both on substantive edits; `verified-against` = HEAD at edit time). `pnpm check:docs` scans 12 files (root, `docs/`, `mock/`) and fails on: a non-40-hex or non-ancestor `verified-against`, a broken markdown link, or strike-through markup in a file without a `status:` key. `status:` (any value) exempts the file from the strike ban; `paths-scope: backend` demotes unresolved paths to info. State only what is true today — keep history in git/ADRs.
- **Backend boundary** — this repo never edits `F:/InferenceAndTrain`; it is the spec and price source, and `pnpm check:public-rate-card` / `pnpm check:gpu-bands` run scripts from it. The band ledger's generator (`scripts/gpu-band-rates.ts`) lives in the BACKEND repo and writes this repo's `src/lib/gpuBands.generated.ts` — the same precedent as `public-rate-card.ts`.

## Testing & QA

- **Vitest 4.1.11 + jsdom 30.0.1**, config inlined in `vite.config.ts` (no separate vitest config file): `environment:'jsdom'`, `globals:true`, `include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'mock/**/*.test.ts']`. **80 suites** match those globs (66 in `src/`, 14 in `mock/`). No `setupFiles`, no coverage, no e2e for the app, no @testing-library, no msw.
- **Conventions** — `describe`/`it`/`expect` only (no `test()`, no `.each`/`.skip`/`.only`); every suite imports explicitly from `vitest` even though `globals:true` is set. Suites open with a `//` header naming the incident/ADR they guard. `globalThis.fetch` is swapped (and restored) in 8 suites; `vi.mock('@/lib/api')` appears in exactly one (`src/pages/playground/useInferenceRunner.test.tsx`); `vi.useFakeTimers()` in exactly 3 files. Co-locate the suite with its subject; the filename must end `*.test.ts`/`*.test.tsx` or it will not run.
- **Harnesses** — `src/test/testkit.tsx` (`renderHook`, `flush`, `flushTask`, `seedOrg`, `resetOrg`, `makeQueryClient`, `withQueryClient`, `ORG`) for React; `mock/testkit.ts` (`call`, `callAsync`, `dig`, `errorCode`, `FakeRes`, `makeDb`/`setNow` fake clock, `demoCookie`, `ORG`) for mock handlers.
- **Load-bearing suites** — `src/lib/transport.contract.test.ts` (envelope peeling + error discrimination); the 9 `mock/contract-*.test.ts` (registry, auth, billing, deploy, projects, acquisition, reserved, training, audit — wire shapes vs console peelers); `src/lib/api.sse.test.ts` + `mock/gateway.test.ts` (SSE, cold start, 429); `src/lib/request-policy.test.ts` (exactly one retry); `src/lib/use-open-on.test.ts` (the empty-list auto-open contract eight pages share); `mock/machines.test.ts` (fake-clock state machines); `src/i18n/locale.test.ts` (zh/en key parity + both `index.html` head copies); `src/i18n/count-keys.test.ts` (a key called with `count` must print that number); `src/lib/nav.test.ts` (mobile route coverage); `src/components/ui/confirm-dialog.test.tsx` (the confirmation tiers — the token gate cannot be walked around, an empty token fails closed, and a reopened dialog never commits the old token); `src/pages/Audit.test.tsx` (the audit trail's three wire facts — the first page's `total`, the keyset walk, and a stale walk's page dropped); `src/pages/notifications.test.tsx` (the inbox's keyset walk — a page whose walk changed under it is dropped); `src/pages/sovereignty-claims.test.ts` (copy whitelist); `src/pages/landing-serif-coverage.test.tsx` (zh glyph subset); `src/edge-contract.test.ts` (nginx ↔ vite proxy + cache contract); `src/pages/billing/estimate-measured-claim.test.ts` (the billing face must not claim an unmeasured 「实测」).
- **Guards outside vitest** — `scripts/check-tokens.mjs` (also `prebuild`), `scripts/check-docs.mjs`, `scripts/sync-openapi.mjs --check`, `tsc --noEmit`, oxlint.
- **Manual collection** — `frontend-postman.json` (21 requests; vars `baseUrl`/`orgId`/`apiKey`) mirrors the console's own request bodies (no card in the training submit). Its two `Auth — Register/Login` requests are the one exception: the console signs in with phone OTP, so those email calls exist only to mint a session cookie for the other 19 (the mock and the real backend both still serve them).
- **Backend-less runs** — `VITE_MOCK="true"` serves the `/api` namespace in-process in dev and preview; the console signs in with phone `13900139000` and the mock's `devCode` hint (the same account as `test@example.com` / `Test1234!` — `mock/README.md` §Demo data).
