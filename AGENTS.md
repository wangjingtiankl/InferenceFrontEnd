---
last-verified: 2026-12-02
verified-against: e554d7f615c86f344939c4e2ab2879119762a153
agent-audience: context
paths-scope: backend
---

# Repository Guidelines

## Overview

Vite 6 + React 19 + TypeScript SPA console for **Togence** (LLM lifecycle: model hub → reserved deploy & purchase → autoscaled deployments → gateway SSE inference/Playground → datasets/training/eval). Read-heavy, org-isolated, SSE-streaming.

Backend = SaasKit control-plane at `F:/InferenceAndTrain`. This repo owns the console only, consumes the backend's `openapi.yaml` read-only, and **never edits the backend** (a generator change lands there as its own commit; the console regenerates).

## Detail docs — read the one that matches your task

- [docs/agents/transport-and-org.md](docs/agents/transport-and-org.md) — envelope peeling, org-guard 400/401/403/404 order, error taxonomy, upload/SSE/polling flows, session teardown.
- [docs/agents/product-surfaces.md](docs/agents/product-surfaces.md) — reserved, serverless, eval, billing, training, public rate card, audit, confirm tiers, registration gate.
- [docs/agents/conventions-and-testing.md](docs/agents/conventions-and-testing.md) — tokens, routing, UX, i18n, tooling, docs stamps, test harnesses and load-bearing suites.
- Other: `frontend-contract.md` (wire semantics; backend `docs/api-contract.md` is normative), `docs/deploy.md` (read before editing `nginx.conf`), `docs/adr/` (ADR-0001 = comment policy), `DESIGN.md`, `GLOSSARY.md`, `mock/README.md`. `docs/key-files.md` is partial — trust the filesystem.

## Architecture

```
Browser :5173 ──(vite proxy /api + /health + /ready)──> Backend :3000 ──> PG / S3 / GPU
   │                                                        (apiFetch, cookie session)
   └──(gatewayFetch, Bearer <apiKey>, credentials:omit)──> Gateway /v1/* ── SSE ──> Playground
```

## Invariants

- **Dual auth** — `apiFetch` (`src/lib/api.ts`): `credentials:"include"` + HttpOnly `session` cookie. `gatewayFetch`: `Bearer <apiKey>`, `credentials:"omit"`, `/v1/*`, POST only; `model` = deployment **name**. A 401 → exactly one single-flight `POST /auth/refresh` + one replay (auth endpoints exempt).
- **One URL join** — call sites pass unprefixed paths (`/models`). `buildUrl` prepends `VITE_API_BASE + "/api"`, rejects absolute paths, exempts only `/health` `/ready`, and **throws** on a caller-supplied `/api` prefix (`/api-keys` is legitimate).
- **Envelope** — `peelEnvelope` is the only transform `apiFetch` runs; never add heuristic or duplicate unwrapping. Endpoint shapes are dug once in `src/lib/resources/*`.
- **Org scoping** — every org-scoped call passes `apiFetch(..., { orgId })` / `useOrgQuery`. Never hand-write `?orgId=` in links/pages or hardcode an orgId (`OrgRouteGate` owns the page URL). Every org id in `mock/` is a uuid.
- **State** — TanStack Query owns server data (`retry:1`, `staleTime:3000`, no focus refetch except `Contracts.tsx`). Zustand (`src/stores/`) holds session/tenant context only; never cache server data in it.
- **Errors** — display with `formatApiError(e, fallback)`; meaning lives in `src/lib/error-taxonomy.ts`; `Retry-After` only via `parseRetryAfter`.
- **No machine names** — the tenant-facing UI never shows GPU type/count, cards, band rungs, rates or measured cost, and request bodies carry none. Details in product-surfaces.md.
- **Comments** — no prose comments in first-party source; decisions go in `docs/adr/`. Tool directives are exempt. Never raise the `check:comments` baseline to silence one.

## Boundaries (mechanically enforced)

- No bare `fetch` (oxlint error; exempt: `src/lib/api.ts`, `report.ts`, `presign-download.ts`, `src/pages/Docs.tsx`, `src/pages/docs/spec.ts`, `mock/**`, `demo/**`, tests).
- No `apiFetch` outside `src/lib/resources/` (exceptions: `stores/auth.ts`, `stores/org.ts`, `components/HealthProbe.tsx`); locked by `resource-boundary.test.ts`.
- No inline wire wrapper at a call site: resource modules own named `*Wire` types, pinned to `openapi.yaml` by `src/types/wire-contract.ts`.
- No hand-written query-key arrays: use `*Keys` factories (`[domain, orgId, leaf, …]`); invalidate via `xxxKeys.all(activeOrgId)`.
- No local re-declaration of single-owner leaves: `states.ts` (state sets), `keyset-walk.ts`, `storageKeys.ts` (all storage keys), `nav.ts` (`ROUTE_MANIFEST`), `constants.ts`, `publicLocale.ts`, `error-taxonomy.ts`, `unwrap.ts` (view formatting, not peeling). No directory barrels (one exception: `ui/list-row.tsx`).
- Never edit `openapi.yaml`, `public/openapi.{yaml,json}`, `src/types/openapi.d.ts` — run `pnpm sync:openapi`.
- TypeScript is `strict` + `noUncheckedIndexedAccess`; alias `@/*` → `src/*`; `cn()` is `filter(Boolean).join(' ')` (no clsx/tw-merge).

## Directories

| Path | Purpose |
|---|---|
| `src/lib/` | React-free logic: transport, state machines, key registries, calculators |
| `src/lib/resources/` | One module per API domain: `*Keys` + fetchers that dig their own shape |
| `src/pages/` | Route components + page-local parts (`landing/`, `billing/`, `deployments/`, …) |
| `src/components/` | Chrome + shared; `ui/` primitives, `blueprint/` shells, `closedLoop/` landing figure |
| `src/stores/` | `useAuth`, `useOrg`, `useLocale` |
| `src/i18n/`, `src/locales/` | i18next; `zh`/`en` books + console-only `operator.{zh,en}.json` (Billing chunk only) |
| `src/types/` | Hand-written `api.ts`, `wire-contract.ts`; `openapi.d.ts` GENERATED |
| `src/test/` | Test harness (`testkit.tsx`, `fetch-stub.ts`) |
| `mock/` | In-process hand-written backend (Vite plugin; never imported by `src/`). Unserved routes answer `mock.ROUTE_NOT_MOCKED`. `VITE_MOCK=true` mounts it before the dev proxy; the chrome shows MOCK MODE |
| `scripts/` | check-* gates, `sync-openapi`, `write-version`, `release-console`, `install-hooks` |
| `en/` | English public HTML entry (real build input) |
| `demo/` | Standalone sub-project, outside build and `verify` |
| `iso-gpu/`, `.impeccable/` | Gitignored scratch |

## Commands

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev                     # Vite :5173, proxies /api /health /ready → :3000
pnpm build                   # check:tokens + tsc + vite build + write-version → dist/
pnpm typecheck               # src/ + tsconfig.node.json (mock/, vite.config.ts)
pnpm lint                    # comment ratchet + oxlint
pnpm check:comments | check:tokens | check:design-tokens | check:docs
pnpm check:public-rate-card | check:gpu-bands | sync:openapi:check   # need ../InferenceAndTrain
pnpm sync:openapi            # backend spec → root + public pair + regen types
npx vitest run [file]        # there is NO `test` script
pnpm verify                  # THE gate (pre-push hook): test:comments → tokens → design-tokens → typecheck → lint → vitest → openapi/rate-card/gpu-bands drift → check:docs
node scripts/release-console.mjs   # prod cut — dry run; --apply cuts
docker compose up --build    # :4173 → nginx → external backend
```

No formatter and no CI; `.githooks/pre-push` runs `pnpm verify`. Env: build-time `VITE_API_BASE`, `VITE_MOCK`, `VITE_AUTH_CLOSED`, `VITE_REGISTRATION_CLOSED`, `SOURCE_COMMIT`; runtime (nginx) `BACKEND_UPSTREAM`, `CSP_CONNECT_SRC`; `.env.example` is the source.

## Docs and tests (essentials)

- Docs carry `last-verified`/`verified-against` stamps; bump both on substantive edits (`verified-against` = HEAD). Run `pnpm check:docs` when editing docs. State only what is true today; history belongs in git/ADRs.
- Vitest + jsdom; `describe`/`it`/`expect` only, explicit `vitest` imports, co-located `*.test.ts(x)`; reuse `src/test/*` and `mock/testkit.ts` harnesses, never suite-local copies. List of load-bearing suites: conventions-and-testing.md.
