# Repository Guidelines

## Project Overview

Vite + React 19 SPA console for **InferenceAndTrain** — LLM lifecycle: model upload/versioning/detection → sizing & deploy planning → autoscaled deployments (cold-start aware) → gateway SSE inference (Playground) → datasets/training/quantization. Backend is SaasKit control-plane (`F:/InferenceAndTrain`) with HttpOnly cookie auth + org-scoped APIs.

## Architecture & Data Flow

**Stack:** Vite 6, React 19, TS 5.8 strict, Zustand, TanStack Query 5, React Router 7, Tailwind 3.

```
Browser :5173 --(Vite proxy 22 prefixes)--> Backend :3000 --(SaasKit + 17 modules)--> PG / S3 / GPU
         --(Bearer sk-* /v1/* via gatewayFetch)--> Gateway SSE
```

**Dual auth:** Control-plane `apiFetch` (`credentials:"include"`, HttpOnly `session` cookie, same-origin) vs. gateway `gatewayFetch` (`Authorization: Bearer sk-*` on `/v1/*`, cookie ignored). See `frontend-contract.md` §2.

**State & data:** Zustand for auth/org (`src/stores/`), TanStack Query for server state (retry 1, `refetchOnWindowFocus: false`, `staleTime 3000`). `App.tsx:AuthGate` → `refresh()` on mount; `Protected` guards all app routes.

**Org isolation:** Every org-scoped call appends `?orgId=activeOrgId` (from `localStorage[ACTIVE_ORG_KEY]`). Cross-org returns `404`, not `403`. Invisible to caller — always pass `orgId` via `apiFetch(..., { orgId })` / `buildUrl`.

**Key flows:**
- **Presigned upload (3-step):** `sha256Hex(file)` (WebCrypto) → `POST /artifacts/blobs/init-upload` → `PUT uploadUrl` → `POST /artifacts/blobs/complete` → `POST /models/:id/versions` (`lineage: upload`) — see `src/pages/ModelDetail.tsx`.
- **Sizing → Deploy:** `GET /models/:id/versions/:v` (detectionResult, 14 families) + `GET /gpu/catalog` → `POST /sizing/plan` → `POST /deployments`.
- **Inference SSE:** `gatewayFetch` + `readSSE()`/`sseParseStream()` (`src/lib/api.ts`), handles `503 cold_start` + `429 retryAfter`.
- **Polling:** `usePoll` (`src/hooks/usePoll.ts`) wraps `useQuery({ refetchInterval })` with `stopWhen`; `DEPLOYMENT_POLLING_STATES` / `TRAINING_ACTIVE` in `src/lib/constants.ts`.

## Key Directories

| Path | Purpose |
|------|---------|
| `src/main.tsx` | Entry — `QueryClient` + `ErrorBoundary` + `App` mount |
| `src/App.tsx` | Router — `/login`, `/register` public; `Protected(Layout)` for 14 app routes |
| `src/pages/` | 15 pages: `Dashboard`, `Models`, `ModelDetail`, `Deployments`, `DeploymentDetail`, `Playground`, `Datasets`, `Training`, `TrainingDetail`, `Quantization`, `GpuCatalog`, `ApiKeys`, `Billing`, `Observability`, `Login`/`Register` |
| `src/components/` | `Layout.tsx` (header, org switcher, nav), `HealthProbe.tsx` (`GET /ready` every 30s), `ErrorBoundary.tsx`, `ui/` primitives |
| `src/stores/` | Zustand: `auth.ts` (session hydration via `/auth/me` fallback `/auth/session`, `extractUser` handles 3 wrapper shapes), `org.ts` (orgs + `activeOrgId` in localStorage, 3 response shapes) |
| `src/lib/` | `api.ts` (central fetch), `utils.ts` (`cn`, `slugify`, `sha256Hex`, `getStoredApiKey`), `constants.ts` (poll budgets, state machines) |
| `src/types/api.ts` | Hand-curated contracts mirroring `openapi.yaml` (ErrorEnvelope, Deployment 9-state, TrainingJob 10-state, etc.) |
| `src/hooks/usePoll.ts` | Polling hook + `useIntervalImmediate` |
| `scripts/sync-openapi.mjs` | Syncs `openapi.yaml` from `../InferenceAndTrain/docs/openapi.yaml` |

## Development Commands

Package manager: **pnpm** (lockfile `pnpm-lock.yaml` v9). Node ≥22 (Dockerfile `node:22-alpine`). No `packageManager`/`engines` field — use `corepack enable`.

```bash
pnpm install --frozen-lockfile   # install
pnpm dev                         # Vite dev :5173 (proxies 22 prefixes → :3000)
pnpm build                       # tsc --noEmit && vite build → dist/ (sourcemap)
pnpm preview                     # serve dist
pnpm typecheck                   # tsc --noEmit (CI verification)
pnpm sync:openapi                # copy openapi.yaml from backend source of truth
pnpm sync:openapi:check          # CI drift check (exits 1 if hash ≠ 284c6461)
pnpm gen:types                   # openapi-typescript openapi.yaml -o src/types/openapi.d.ts
```

`pnpm lint` / `pnpm format` scripts exist but **broken** — `eslint`/`prettier` not in `devDeps` and no config files; do not rely on them until deps added.

**Env:** `cp .env.example .env` — single var `VITE_API_BASE=""` (same-origin via proxy). Staging override `https://api.staging.example.com` needs CORS + `Allow-Credentials` + `SameSite=None`. `ARG VITE_API_BASE` baked at `docker build`.

**Docker:** `docker compose up --build` (frontend `4173:80` → nginx, `proxy_buffering off` for SSE, `try_files $uri /index.html`).

**Verify:** `pnpm typecheck && pnpm build` + `curl http://localhost:5173/ready` (or `curl http://localhost:3000/ready`).

## Code Conventions & Common Patterns

**TypeScript:** `strict` + `noUncheckedIndexedAccess` + `isolatedModules`, `ES2022`/`ESNext`, `@/*` → `src/*` alias, `jsx: react-jsx`. `src/vite-env.d.ts` types `VITE_API_BASE`.

**Formatting:** Tailwind-driven (`index.css` OKLCH vars for `border/input/ring/...` — Paper×Clay×Sage: `--ink`/`--clay`/`--sage` etc via `var(--...)`). `cn()` in `src/lib/utils.ts` for class merging. No enforced eslint/prettier currently. This project uses OKLCH, not HSL.

**Naming:** Components `PascalCase` (`ModelDetail.tsx`), hooks `use*`, stores `useAuth`/`useOrg`, constants `SCREAMING_SNAKE` (`DEPLOYMENT_POLL_MS = 3000`), API helpers `apiFetch`/`gatewayFetch`.

**Error handling:** Two error classes in `src/lib/api.ts` — `ApiError` (control-plane `ErrorEnvelope { code: "domain.CODE", message }`) vs `GatewayApiError` (`{ error: { type, code } }`). `parseError` branches on shape + extracts `Retry-After`. `ErrorBoundary` + `InlineError` display `code:message` with Retry/Reload.

```ts
// Control-plane (org-scoped, cookie auth)
const data = await apiFetch<Model>('/models/123', { orgId: activeOrgId })
const list = await apiFetch<{data: Model[]}>('/models', { params: { limit: 20 }, orgId })

// Gateway (Bearer, model = deployment name not id)
const res = await gatewayFetch('/v1/chat/completions', apiKey, { model: deployment.name, stream: true })
for await (const chunk of readSSE(res)) { /* SSE delta */ }
```

**Async:** `async/await` everywhere; `readSSE` is `AsyncGenerator<string>`; `usePoll(key, fetcher, { enabled, interval, stopWhen })` for state machines; `COLD_START_HOLD_MS 5000` / `DEPLOYMENT_POLL_BUDGET_MS 120_000`.

**State management:** Zustand only — no Context/Redux. `create<State>((set) => ({ ... }))`; `activeOrgId` persisted via `localStorage`. TanStack Query for server cache; never duplicate server state in Zustand.

**Routing:** `BrowserRouter` + `Routes` in `App.tsx`; `Protected` wrapper checks `useAuth().user`; wildcard `*` → `/`.

**Do not:** Edit `openapi.yaml` in place (source of truth is `../InferenceAndTrain/docs/openapi.yaml` — use `pnpm sync:openapi`); hardcode `orgId` (use `useOrg().activeOrgId`); use `fetch` directly (use `apiFetch`/`gatewayFetch`).

## Design Constraints

Paper×Clay×Sage tokens are the single source of truth (`DESIGN.md` → `src/index.css` vars → `tailwind.config.js`). Enforced by `pnpm check:tokens` (baseline `.token-baseline.json`).

- **No bare `rounded`** — bare `rounded` (= 4px) is forbidden. Use semantic tiers `rounded-control` (controls/buttons/inputs, 0.75rem), `rounded-card` (cards/containers, 1rem), `rounded-row` (list rows, 0.5rem), `rounded-pill` (badges, 9999px), or explicit `rounded-md/lg/xl/2xl`. Default radius is `var(--radius)` (`borderRadius.DEFAULT` for ticket 14). Guard: `bareRounded`.
- **No hard-coded `oklch(`** — never write `oklch(` literals outside `src/index.css` variable definitions. Use semantic Tailwind tokens `text-ink` / `text-ink-muted` / `text-ink-subtle` / `border-line` / `border-line-strong` / `bg-surface` / `bg-surface-sunken` / `bg-clay` / `text-sage` etc (which resolve to `var(--ink)` …). Guard: `oklch`.
- **No Tailwind default colors** — never use `zinc-*` / `emerald-*` / `amber-*` / `red-*` / `blue-*` / `slate-*` / `gray-*` in `src/`. Use Paper×Clay×Sage tokens; state colors must go through `stateBadge()` / `badge.tsx` variants only. Guard: `tailwind`.
- **No raw JSON in JSX** — never render `JSON.stringify` directly; use `JsonViewer` / `CopyableId` + `unwrap` helpers. Guard: `jsonStringify`.

All color variables are OKLCH (`oklch(L C H)`), not HSL — see `src/index.css` `:root`.

## Important Files

| File | Why it matters |
|------|---------------|
| `src/main.tsx` | Entry — QueryClient config |
| `src/App.tsx` | All routes + auth gate |
| `src/lib/api.ts` | **Core** — `ApiError`/`GatewayApiError`, `buildUrl`, `apiFetch`, `gatewayFetch`, `sseParseStream`/`readSSE` |
| `src/lib/constants.ts` | Poll intervals, state-machine arrays (`DEPLOYMENT_POLLING_STATES`, `TRAINING_ACTIVE`) |
| `src/stores/auth.ts` | Session hydration, login/register/logout |
| `src/stores/org.ts` | Org list, `ACTIVE_ORG_KEY` persistence, `createOrg` slugify |
| `src/types/api.ts` | API contracts (Deployment/Training/Model/DetectionResult) |
| `vite.config.ts` | Alias `@` + 22 proxy prefixes (mirrors backend `web/vite.config.ts`) |
| `openapi.yaml` | OpenAPI 3.1.0 contract (609 lines, 16 tags) — never edit directly |
| `frontend-contract.md` | Semantics YAML can't capture (state machines, error envelope, upload/SSE flows) |
| `frontend-quickstart.md` | Runbook: staging vs local vs mock modes |
| `nginx.conf` | Prod proxy + SSE `proxy_buffering off` + SPA fallback |
| `Dockerfile` / `docker-compose.yml` | Multi-stage `node:22` → `nginx:alpine`, `4173:80` |
| `scripts/sync-openapi.mjs` | OpenAPI drift detection (sha256 8-char hash) |

## Runtime/Tooling Preferences

- **Runtime:** Node ≥22. **Package manager:** pnpm ≥11 (`pnpm-lock.yaml` only — no `yarn.lock`/`package-lock.json`/`bun.lockb`). Use `corepack enable && pnpm install --frozen-lockfile`.
- **Build:** `tsc --noEmit && vite build` → `dist/` (`sourcemap: true`). No test bundling config.
- **Dev proxy:** 22 prefixes (`/auth`, `/orgs`, `/billing`, `/audit`, `/notifications`, `/api-keys`, `/webhooks`, `/health`, `/ready`, `/models`, `/deployments`, `/training`, `/datasets`, `/gpu`, `/sizing`, `/dispatch`, `/pool`, `/queue`, `/quantization`, `/v1`, `/observability`, `/artifacts`) → `http://localhost:3000` (dev) / `http://backend:3000` (nginx prod).
- **Styling:** Tailwind 3.4 + PostCSS + autoprefixer; `tailwind.config.js` extends OKLCH CSS vars (`src/index.css` `--ink`/`--line`/`--surface`/`--clay`/`--sage` etc via `var(--...)`); this project uses OKLCH, not HSL.
- **No eslint/prettier** installed despite scripts — add deps + config before using `pnpm lint`/`format`.
- **No `.nvmrc`/`.node-version`/`.editorconfig`**.

## Testing & QA

**Current state: no test infrastructure.** No framework, no `test` script, no `*.test.*`/`*.spec.*` files, no `setupFiles`, no coverage, no CI (no `.github/workflows`).

- **Closest verifiable checks:** `pnpm typecheck` and `pnpm build`; manual `curl /ready`; `frontend-postman.json` collection (`{{baseUrl}}`/`{{orgId}}`/`{{apiKey}}`).
- **Backend reference:** `../InferenceAndTrain/test/isolation-proof.test.ts` etc. exist but not in this repo.

**When adding tests (recommended: Vitest + React Testing Library + jsdom + MSW):**

```bash
pnpm add -D vitest jsdom @testing-library/react @testing-library/jest-dom msw
# add to package.json: "test": "vitest", "test:coverage": "vitest run --coverage"
pnpm test                # watch
pnpm test -- --run       # CI single run
```

- Place tests as `src/**/*.test.tsx` + `e2e/**` (Playwright for cold-start/503/SSE).
- Mock `apiFetch`/`gatewayFetch`/`readSSE` via MSW; mock `localStorage[ACTIVE_ORG_KEY]` and HttpOnly cookie (`credentials:"include"`).
- Prime candidates: `src/lib/api.ts` error branching, `src/stores/auth.ts` `extractUser`, `src/hooks/usePoll.ts`, presigned upload `sha256Hex` flow.
- Add separate `tsconfig` include for test globs; add `test` block to `vite.config.ts` (`environment: jsdom`, `setupFiles`).

No coverage thresholds defined — establish with `c8`/`v8` when Vitest is added.
