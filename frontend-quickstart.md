---
last-verified: 2026-09-26
verified-against: b1ad530e070ce5b897c529a498a0ce71310819ac
agent-audience: context
---

# Frontend Quickstart — Zero Repo Access

> Goal: frontend team ships without reading `src/`. Only `openapi.yaml` + `frontend-contract.md` (both at the frontend repo root; the backend repo keeps them under `docs/`) + this file. §1B/§1C and §5 run in the **backend** repo (`InferenceAndTrain`); §1D runs in the frontend repo.

## 1. Four ways to run

> Production / single-host Docker deploy: `docs/deploy.md` (TLS termination, `BACKEND_UPSTREAM` wiring, port hygiene).

### A. Prod (recommended, zero setup)
```
API/WEB: https://togence.com   (single env — real providers, real billing;
         staging.togence.com is a legacy alias and still resolves)
Login:   phone OTP — ask the owner for the current seeded-org handoff
Key:     sk-… for POST /v1/* — transmit out-of-band, never commit it
```
Prod is same-origin and scale-to-zero. Ask the owner for the current seeded org/model; do not rely on demo email credentials. A first inference may return `503 + Retry-After` while a deployment wakes, then converge to `200`. `curl https://togence.com/ready` → `{"status":"ok"}`.

### B. Local full stack (5 min)
```bash
# prerequisites: Node ≥22, pnpm ≥11, Docker
cp .env.example .env          # generate JWT_SECRET: openssl rand -base64 48
# edit .env if needed — DATABASE_URL defaults to postgres://saaskit:saaskit@localhost:5432/saaskit
docker run -d --name saaskit-pg -e POSTGRES_USER=saaskit -e POSTGRES_PASSWORD=saaskit -e POSTGRES_DB=saaskit -p 5432:5432 postgres:16
pnpm install
pnpm db:setup                 # idempotent, collects @saaskit/* + ./migrations → saaskit_migrations
pnpm dev                      # :3000  (tsx watch src/index.ts)
# in another terminal — the console is a separate repo (backend no longer ships web/):
cd F:/InferenceFrontEnd && pnpm dev   # :5173, proxies 27 prefixes to :3000 — cookie flows same-origin
curl http://localhost:3000/ready
```

Mock fallbacks are development-only: when real storage/GPU/runtime/training/payment provider env is absent, the backend composes mocks; `NODE_ENV=production` refuses to boot if any provider slot would fall back to a mock. Detection, sizing, fake GPU bring-up, and fake-runtime SSE work without cloud credentials. Browser presigned uploads still need real S3/MinIO because the storage mock's presigned host is not reachable.
Phone OTP login (contract §2.3): set `PHONE_AUTH_ENABLED=true`; without `SMS_ALIYUN_*`, non-production uses the console OTP stub (or explicit `SMS_DEV_STUB=true`). Production requires the real SMS provider.

### C. Mock server only (no PG, pure unit)
```bash
npx swagger-mock-api docs/openapi.yaml --port 3001
# or: prism mock docs/openapi.yaml
```
Frontend hits `http://localhost:3001` via `baseUrl`. Useful for UI scaffolding when backend is down.

### D. Frontend-embedded mock (recommended for UI work — zero setup, everything clickable)
```bash
# in the frontend repo
cp .env.example .env            # ensure VITE_MOCK="true"
pnpm dev                        # :5173 — banner prints demo credentials
```
`mock/` (Vite plugin, `VITE_MOCK=true`) serves all 27 prefixes in-process: cookie auth (incl. `/auth/phone/*` OTP login/register and `/auth/refresh` — send-code returns a mock-only `devCode` field with the code, since there is no SMS channel; see contract §2.3), org isolation, upload (presigned PUT sink), deployment/training state machines, billing, observability, the notifications inbox (`/notifications/inbox*`, with a seeded `billing.pool_reminder` notice whose `data.actionUrl` makes the action link demoable), and `/v1/*` SSE inference with cold-start (inference on `llama-cold` → `503` + auto-retry) and rate-limit triggers (prompt containing `/429` or `/quota`). Demo login `test@example.com / Test1234!`, org `acme`, key `sk-demo-0123456789abcdef0123456789abcdef`. In-memory state resets on dev-server restart. Full details + fidelity notes: `mock/README.md`.

## 2. Minimal integration test (copy-paste)

```bash
BASE=http://localhost:3000
# backend must have AUTH_EMAIL_AUTH_ENABLED=true for this email-only curl smoke
ORG=$(curl -s -X POST $BASE/auth/register -H "Content-Type: application/json" -d '{"email":"fe-test@example.com","password":"Test1234!","name":"FE"}' | jq -r .data.user.id)
# login → cookie jar
curl -c jar.txt -X POST $BASE/auth/login -H "Content-Type: application/json" -d '{"email":"fe-test@example.com","password":"Test1234!"}'
# org
ORGID=$(curl -s -b jar.txt -X POST $BASE/orgs -H "Content-Type: application/json" -d '{"name":"acme-fe"}' | jq -r .data.org.id)
# model + version (upload path uses presigned PUT — see frontend-contract.md §7.1; here we short-circuit with manifestUri)
MODEL=$(curl -s -b jar.txt -X POST $BASE/models?orgId=$ORGID -H "Content-Type: application/json" -d '{"name":"hello"}' | jq -r .data.model.id)
# assumes blob already in S3 mock; in real flow do init-upload → PUT → complete
curl -b jar.txt $BASE/models?orgId=$ORGID | jq .
```

## 3. Frontend env checklist

| Var | Value (local) | Notes |
|---|---|---|
| `VITE_API_BASE` | `""` (same-origin) or `http://localhost:3000` | Vite proxy needs `""`; separate deploy needs full url + `credentials:include` |
| `DATABASE_URL` | `postgres://saaskit:saaskit@localhost:5432/saaskit` | backend only |
| `JWT_SECRET` | `≥32 chars` | backend fail-fast if dev default in `NODE_ENV=production` |

Never log `config` (secrets unredacted). Never pass `?orgId=` as `:id` — `resolveOrg` steals it.

## 4. What to build first (order prevents block)

1. Auth + org switcher (follow this repo's `src/App.tsx:AuthGate`) → verify `GET /models?orgId=` works.
2. Upload → model → version (3-step presigned, see contract §7.1) → poll `available`.
3. Sizing → deployment → poll `ready` (state machine §6.1) → inference `POST /v1/chat/completions {model: deploymentName}` non-stream.
4. Add SSE `stream:true` + rate-limit/cold-start retry.
5. Training datasets → jobs → poll → cancel/resume (§6.2).

## 5. Verification before handoff

```bash
pnpm typecheck                          # tsc --noEmit
pnpm test                               # vitest run — parallel unit+db projects; needs PG, db suites FAIL without it (pg-required)
curl http://localhost:3000/ready | jq . # {"status":"ok"}
npx swagger-cli validate docs/openapi.yaml
```

Frontend owns `localStorage ACTIVE_ORG_KEY`; backend owns `?orgId=` filtering. Contract violation = `400/404/409` with `domain.CODE` — surface it, don't swallow.
