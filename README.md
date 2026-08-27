# InferenceFrontEnd — Console

`Vite + React 19 + TypeScript strict + TanStack Query + Zustand + React Router` scaffold for `F:\InferenceAndTrain` backend.

## Stack

- **Build:** `Vite 6` + `@vitejs/plugin-react` (`esbuild jsx:automatic`)
- **Lang:** `TypeScript 5.8 strict` (`noUncheckedIndexedAccess`)
- **UI:** `React 19`, `react-router-dom 7`, `zustand 5`, `@tanstack/react-query 5`, `tailwindcss 3`
- **API:** typed fetch client (`src/lib/api.ts`) — `credentials:include` for control plane, `Bearer sk-*` for `POST /v1/*`; `openapi.yaml` is still source of truth (regenerate `src/types/api.ts` from Zod if needed)

## Run

```bash
cp .env.example .env   # VITE_API_BASE="" for Vite proxy :5173 → :3000
pnpm install
pnpm dev               # http://localhost:5173
pnpm typecheck         # tsc --noEmit
pnpm build             # tsc --noEmit && vite build → dist/
```

Backend must be running (`F:\InferenceAndTrain: pnpm dev :3000`). Vite proxies 22 API prefixes (see `vite.config.ts`) so the HttpOnly `session` cookie flows same-origin. Staging: set `VITE_API_BASE=https://api.staging.example.com` and ensure CORS + `Allow-Credentials`.

## Pages & contract mapping

| Route | Contract | Notes |
|---|---|---|
| `/login` `/register` | `frontend-contract.md §2` | `POST /auth/login` → HttpOnly cookie, no token storage |
| `/` Dashboard | §8 | `GET /ready`, org-scoped counts |
| `/models` `/models/:modelId` | §5 §7.1 | Create model, 3-step presigned `init-upload → PUT → complete` (`WebCrypto sha256`), `POST /models/:id/versions` then poll `validating→available` (detection 5-level fallback) |
| `/deployments` `/deployments/:id` | §5 §6.1 §7.2 | `POST /sizing/plan` from `DetectionResult` + catalog → `POST /deployments` → poll `creating→provisioning→loading→ready` (8-state + `failed`), `idle→scaling_down→scaled_to_zero`, cold-start `503 Retry-After:5` |
| `/playground` | §7.3 §4.3 | `POST /v1/chat/completions {model: deploymentName}` (not id) — `stream:true` → `text/event-stream` SSE, handles `503 cold_start` retry + `429 TOKEN_RATE_LIMITED` |
| `/datasets` `/training` `/training/:id` | §6.2 §7.4 | `POST /datasets` → `POST /training/jobs {method: sft/dpo/lora/...}` → poll 10-state, `cancel`/`resume` (OOM non-recoverable) |
| `/quantization` | §7.5 | `GET /quantization/options/:versionId` → `POST /quantization/pre-quantize` (awq/gptq/gguf → derived `quantize` version) / `POST /quantization/select` (bitsandbytes) |
| `/gpu` | §7.2 | `GET /gpu/catalog`, `GET /gpu/capacity/:type`, `/pool/state`, `/queue/state`, `/dispatch/*` |
| `/keys` | §2.2 | `POST /api-keys?orgId=` → `sk-…` once (persist per-org in `localStorage inference_api_key`) |
| `/billing` `/observability` | §8 | `GET /billing/*/usage?orgId=&from=&to=` + `POST /billing/training/estimate`, `GET /observability/*` (tenant reads, not OTel direct) |

All org-scoped calls append `?orgId=${activeOrgId}` (`activeOrgId` in `localStorage ACTIVE_ORG_KEY`). Missing → `400 core.INVALID_ARGUMENT`. Cross-org → `404` not `403` (invisible isolation).

## Handoff inbox (unchanged)

| File | Source | Use |
|---|---|---|
| `openapi.yaml` | `F:\InferenceAndTrain/docs/openapi.yaml` | Generate `npx openapi-typescript openapi.yaml -o src/api.d.ts` |
| `frontend-contract.md` | `docs/frontend-contract.md` | Semantics YAML can't capture |
| `frontend-quickstart.md` | `docs/frontend-quickstart.md` | 3 ways to run + 5-step build order |
| `frontend-postman.json` | `docs/frontend-postman.json` | Postman collection with `{{baseUrl}}/{{orgId}}/{{apiKey}}` |

Do not edit `openapi.yaml` in-place — copy from backend when it regenerates.

## Verification

```bash
pnpm typecheck
pnpm build
curl http://localhost:3000/ready # {"status":"ok"}
curl -b jar.txt http://localhost:3000/models?orgId=$ORG | jq .
curl http://127.0.0.1:5173/ready  # via Vite proxy :5173→:3000 (same-origin)
```

## Env: local vs staging

| Mode | `VITE_API_BASE` | Cookie | How |
|---|---|---|---|
| **Local dev** (recommended) | `""` (empty) | `HttpOnly session` flows via Vite proxy `http://localhost:5173 → http://localhost:3000` | `F:\InferenceAndTrain: DATABASE_URL=postgres://saaskit:saaskit@localhost:5433/saaskit pnpm dev :3000` + `F:\InferenceFrontEnd: pnpm dev :5173` |
| **Staging / separate deploy** | `https://api.staging.example.com` | Requires `credentials:include` + `Access-Control-Allow-Origin: https://console...` + `Allow-Credentials` + `SameSite=None; Secure` cookie | `VITE_API_BASE=https://api... pnpm build && pnpm preview` |
| **Docker (prod-like)** | `""` built-in, nginx proxies `/auth|/models|/v1|...` to `http://backend:3000` | Same-origin at `:80` | `docker build -t inference-frontend . && docker run -p 4173:80 inference-frontend` or `docker compose up frontend` |

Backend `.env` note: repo default `DATABASE_URL=postgres://saaskit:saaskit@localhost:5432/saaskit` but local Docker has `saaskit-postgres-1` on `5433:5432` — use `DATABASE_URL=postgres://saaskit:saaskit@localhost:5433/saaskit` (verified healthy, 48 relations, `psql -p 5433 -U saaskit -d saaskit -c "\dt"`). `tokenmart` on `:5432` is separate.

## Docker

```bash
# Build-time API base: "" = same-origin nginx proxy (default), or set staging URL
docker build --build-arg VITE_API_BASE=https://api.staging.example.com -t inference-frontend .
docker run -p 4173:80 inference-frontend # http://localhost:4173 → nginx → backend:3000
# Or compose (frontend only; backend must still run via pnpm dev or its own compose)
docker compose up frontend
```

`nginx.conf` proxies 22 API prefixes + SSE (`proxy_buffering off`) to `http://backend:3000`.

## Sync & types

`openapi.yaml` is source of truth (generated from `src/modules/*/module.ts + Zod`). Never edit in place:

```bash
pnpm sync:openapi        # copy from ../InferenceAndTrain/docs/openapi.yaml
pnpm sync:openapi:check  # CI: exits 1 if stale (284c6461 current)
pnpm gen:types           # openapi-typescript → src/types/openapi.d.ts (optional, src/types/api.ts is hand-curated strict subset)
```

Auth compat: backend `SaasKit v2` exposes `GET /auth/me` (wrapped `{success,data:{user}}`), docs still list `GET /auth/session` — `src/stores/auth.ts` tries `me` then falls back to `session`, and handles both wrapped/unwrapped shapes via `extractUser`. Same for `POST /auth/login|register` (already sets cookie).

## Handoff checklist

- [ ] Backend `pnpm dev :3000` healthy: `curl http://localhost:3000/ready → {"status":"ok"}` (and `5433` DB)
- [ ] Frontend `pnpm dev :5173` proxies: `curl -c jar.txt http://127.0.0.1:5173/auth/me` + `curl -b jar.txt http://127.0.0.1:5173/orgs | jq`
- [ ] E2E `proxy-org → proxy-model2 (01M11HY6PN...) → version validating` verified via `curl -b jar.txt http://127.0.0.1:5173/models/…/versions/…?orgId=…` + `GET /gpu/catalog`
- [ ] `pnpm typecheck && pnpm build` green (117 modules, `dist/` emitted)
- [ ] `HealthProbe` in header shows `API ok` (reads `/ready` every 30s), `ErrorBoundary` catches render crashes
```
