---
doc-type: runbook
status: living — run modes + deployment topology; update when compose/nginx/env/auth surfaces change
paths-scope: frontend
last-verified: 2026-11-16
verified-against: 8d2b3a3186220fa0f81efbffe7765a26738aed5b
---

# Deploy & Ops — Togence console

Scope: how to run the console — the three run modes (prod / local full stack /
embedded mock), the shipped container topology, and the public-deploy checklist.
Wire semantics live in `frontend-contract.md`; mock internals and demo seeds
live in `mock/README.md`.

## Run modes

**A. Prod** — `https://togence.com` (single env — real providers, real billing).
Login: phone OTP —
ask the owner for the current seeded-org handoff; `sk-*` keys transmit
out-of-band, never committed. A first inference may return `503 + Retry-After`
while a deployment wakes, then converges. `curl https://togence.com/ready` →
`{"status":"ok"}`.

**B. Local full stack** — backend + PG run in `InferenceAndTrain` (Docker PG →
`pnpm db:setup` → `pnpm dev` :3000 — that repo's runbook owns the details).
Console side: `pnpm dev` here (:5173, `VITE_MOCK="false"`) proxies `/api` +
the root probes `/health` `/ready` to :3000, so cookie auth flows same-origin.
Gotcha: browser presigned
uploads need real S3/MinIO even locally — the backend storage mock's presigned
host is not reachable (§7).

**C. Embedded mock** — `VITE_MOCK="true"` + `pnpm dev` (:5173, banner prints demo
credentials). `mock/` serves the whole `/api` namespace (+ `/health` `/ready`)
in-process — every page and flow
clickable with zero backend (OTP via the mock-only `devCode` field, cold-start
via the `llama-cold` seed, rate limits via `/429` in the prompt). Console sign-in
is the phone path: `13900139000` + the `devCode` hint (same account as
`test@example.com / Test1234!`), org `acme`, key
`sk-demo-0123456789abcdef0123456789abcdef`.
Seeds, triggers and fidelity notes: `mock/README.md`.

**Smoke test** (real backend; needs `PHONE_AUTH_ENABLED=true` — the console's
only sign-in surface). The OTP does **not** come back in the response: without
`SMS_ALIYUN_*` the backend logs it to the SERVER console
(`[sms-console-dev] OTP for <phone>: <code>`), so read the code from there
between the two calls:

```bash
BASE=http://localhost:3000
PHONE=13900139000
curl -s -X POST $BASE/api/auth/phone/send-code -H "Content-Type: application/json" -d "{\"phone\":\"$PHONE\"}"
# → read the 6-digit code from the backend log line above, then:
curl -s -X POST $BASE/api/auth/phone/register -H "Content-Type: application/json" -d "{\"phone\":\"$PHONE\",\"code\":\"<CODE>\",\"name\":\"FE\"}"
curl -c jar.txt -X POST $BASE/api/auth/phone/login -H "Content-Type: application/json" -d "{\"phone\":\"$PHONE\",\"code\":\"<CODE>\"}"
ORGID=$(curl -s -b jar.txt -X POST $BASE/api/orgs -H "Content-Type: application/json" -d '{"name":"acme-fe"}' | jq -r .data.org.id)
curl -b jar.txt "$BASE/api/models?orgId=$ORGID" | jq .
```

The email path (`POST /auth/login` + `POST /auth/register`) is **not** the
console's surface and is closed by default: `AUTH_EMAIL_AUTH_ENABLED` defaults
to false (the routes answer `501 auth.EMAIL_AUTH_DISABLED`), and enabling it
under `NODE_ENV=production` makes the backend refuse to boot — the only wired
verify/reset callbacks are dev stubs that log the live token.

Verify before handoff: `pnpm typecheck && npx vitest run` (there is no `pnpm
test` script) + `curl http://localhost:3000/ready`; OpenAPI validity is checked
backend-side (`npx swagger-cli validate docs/openapi.yaml` in
`InferenceAndTrain`). Never log `config` (secrets unredacted); never pass
`?orgId=` as `:id` — `resolveOrg` steals it (contract §3).

## 1. Topology

```
browser ──TLS──> [TLS terminator] ──HTTP──> frontend nginx :80 ──> static SPA
                                                    │
                                                    └─> /api/* + /health /ready ──> BACKEND_UPSTREAM (default backend:3000)
                                                                                            └─> PG / S3 / GPU
```

Dual auth passes straight through the proxy untouched: control-plane calls carry
the HttpOnly `session` cookie; `/v1/*` carries `Authorization: Bearer sk-*`.
`model` in gateway calls is the deployment **name**.

## 2. Container mechanics

`Dockerfile` = `node:22-alpine` build (`pnpm install` → `pnpm build` → `dist/`) →
`nginx:alpine` runtime. `nginx.conf` is copied to
`/etc/nginx/templates/default.conf.template` — the nginx entrypoint envsubst's
`${BACKEND_UPSTREAM}` at container start (nginx's own `$vars` stay literal).

- **`BACKEND_UPSTREAM`** is the only runtime knob (`ENV` default `backend:3000`;
  override via `-e` / compose `environment:` — no rebuild needed).
- **Upstream resolves at request time**, not startup: `resolver 127.0.0.11`
  (Docker embedded DNS) + `set $backend` + `proxy_pass $backend`. Unresolvable
  upstream → `502`, not an nginx emerg exit; backend may start after frontend.
- **API location**: `^/(api|health|ready)(?:/|$)` — the whole CP API lives
  under `/api` (backend `basePath`); `/health` `/ready` are the only core
  probes left at root. No console page path collides with an API prefix
  anymore, so the old `Accept: text/html` → `/index.html` disambiguation is
  gone — a bare page URL like `/models` is pure SPA now.
- **English entry**: the build emits a second document, `dist/en/index.html`
  (English og/hreflang head; the SPA bundle is shared — only the head differs).
  `location = /en/index.html` + `location /en/` serve `/en/*` under the same
  no-cache contract as `/`; bare `/en` canonicalizes via 308 to `/en/`. The
  URL→language rule lives in `src/lib/publicLocale.ts` (`/en/*` forces `en` —
  the premise for the hreflang pair); dev/preview mirror the fallback via the
  `en-entry-fallback` middleware in `vite.config.ts`.
- **SSE**: `proxy_buffering off` + `proxy_cache off` + `proxy_read_timeout 300s`.
  Any additional proxy in front must not buffer either, or SSE stalls.
- **Healthcheck**: `wget -qO- http://127.0.0.1/ready` — goes through the proxy to
  the backend, so `unhealthy` honestly means "backend unreachable". Uses
  `127.0.0.1` not `localhost`: in-container `localhost` resolves to `::1` while
  nginx binds IPv4 only.

## 3. Single-host deploy (docker compose)

```bash
# 1. backend on :3000 — InferenceAndTrain: PG + pnpm db:setup + pnpm dev (or node dist)
#    never expose :3000 publicly; nginx is its only consumer
#    `pnpm dev` loads NO .env (all-mock providers → phone + email auth OFF) → the
#    console's sign-in answers 501. Real env: `pnpm exec tsx --env-file=.env src/index.ts`
#    with PHONE_AUTH_ENABLED=true in that .env (see §7).
# 2. pick the upstream wiring:
docker compose up -d --build                                    # backend = compose service "backend" on shared network
BACKEND_UPSTREAM=host.docker.internal:3000 docker compose up -d # backend runs on the host (pnpm dev / dist)
BACKEND_UPSTREAM=10.0.0.5:3000 docker compose up -d             # backend on another host
```

Linux + `host.docker.internal`: add `extra_hosts: ["host.docker.internal:host-gateway"]`
to the service (built-in on Docker Desktop Win/Mac). If you define a real
`backend` service in compose, restore `depends_on: { backend: { condition: service_healthy } }`.

### 3.1 Releasing the console to the prod host (scripted)

`scripts/release-console.mjs` turns the console cut into one command. It is a
**dry run by default** — it prints every command and stops; `--apply` really cuts.

```bash
node scripts/release-console.mjs                          # dry run: the whole plan
node scripts/release-console.mjs --apply                   # really cut (gate → build → cut → verify)
node scripts/release-console.mjs --apply --flag VITE_REGISTRATION_CLOSED=false
```

Order of operations: the working tree must be clean and `--commit` must be HEAD
(never ship a build that isn't the tree you mean) → `pnpm verify` (the gate does
not run because you're deploying) → `pnpm build` with the prod flags below →
`dist/version.json` must claim the same commit and the bundle must not contain
`sk-demo-` (the mock demo key) → `scp dist` to `<prod-dir>/deploy/console-<sha>/`
→ the host bakes an overlay `FROM prod-caddy:latest` + `RUN rm -rf /console/*` + `COPY dist/ /console/` (the rm matters: COPY alone leaves the previous build's chunks in the image — four releases later /console/assets held 591 files against 131 in the current build, and the image grew 134MB → 203MB)
→ the current `prod-caddy:latest` is tagged `prod-caddy:rollback-<timestamp>`
→ the new tag goes to `latest` and `docker compose up -d --no-deps caddy` → the live
`GET /version.json` must claim that commit and `/ready` must be green. On
failure the script prints the rollback command.

The prod build flags live at the top of the script (`PROD_BUILD_FLAGS`):
`VITE_MOCK=false`, `VITE_AUTH_CLOSED=false`, `VITE_REGISTRATION_CLOSED=true`.
**To change what the live console looks like, change them there and commit** — a
flag typed on the command line is a flag nobody remembers, and that is how the
console drifted 16 days behind the API in the first place.

Rollback:

```bash
ssh <host> 'docker tag prod-caddy:rollback-<ts> prod-caddy:latest && cd <prod-dir> && docker compose up -d --no-deps caddy'
```

The script rebuilds the `caddy` container only — `--no-deps` keeps the backend
container out of it (a plain `docker compose up -d caddy` also pulls the
dependencies up and recreates them when compose thinks they drifted). It does
not touch the backend's image or config, the remote `.env`, or the Caddyfile.

### 3.2 The prod edge serves TWO console documents (zh `/`, en `/en/*`)

The console build ships two HTML inputs: `index.html` (zh, `/`) and
`en/index.html` (en, `/en/*`). The SPA under `/en/*` **is** the English page —
the language is forced by the URL (`src/lib/publicLocale.ts`) and the English
document carries the English `<head>` (og/hreflang copy).

**prod does not run this repo's nginx.** The console is baked into the caddy
image at `/console`, and the edge is the **backend repo's**
`deploy/Caddyfile.prod` (mounted read-only into the container from
`<prod-dir>/deploy/`). It must give `/en/*` the **English** document:

```caddy
	@enEntry path /en/*
	handle @enEntry {
		root * /console
		try_files {path} /en/index.html
		header Cache-Control "no-cache"
		file_server
	}
	redir /en /en/ 308
```

Without that handler the catch-all (`try_files {path} /index.html`) serves the
**zh** document at `/en/*` — an English reader gets a Chinese tab title and a
Chinese share preview. Same drift class as gh #73, one layer down: the copy
was right in the artifact and wrong at the edge.

This repo's `nginx.conf` (the docker-compose path) already carries the mirror
locations (`= /en/index.html`, `/en/` → `try_files … /en/index.html`, `= /en` →
308). Both sides are guarded: `src/edge-contract.test.ts` for the nginx
locations, the backend repo's
`F:/InferenceAndTrain/test/caddy-proxy-table.test.ts` for the prod Caddyfile.

Changing the prod edge is a **backend-repo** change (its own commit, its own
gate), then the file goes to the host and the container restarts:

```bash
# on the host — validate before it goes live, keep the old file
scp <backend-repo>/deploy/Caddyfile.prod root@<host>:/root/prod/deploy/Caddyfile.prod.new
ssh root@<host> 'docker exec -i prod-caddy-1 caddy validate --config - --adapter caddyfile < /root/prod/deploy/Caddyfile.prod.new'
ssh root@<host> 'cp /root/prod/deploy/Caddyfile.prod /root/prod/deploy/Caddyfile.prod.bak-<ts> \
  && cat /root/prod/deploy/Caddyfile.prod.new > /root/prod/deploy/Caddyfile.prod \
  && cd /root/prod && docker compose restart caddy'
```

Three things about that sequence, all learned the hard way:

- **`cat … >` and not `mv`** — the config is a read-only bind mount, so the
  container must keep seeing the same inode.
- **`caddy reload` does not work here** — the Caddyfile sets `admin off`, so the
  admin API refuses the reload (`dial tcp [::1]:2019: connection refused`). The
  container has to restart; it re-reads the file at startup.
- **`docker compose up -d --no-deps caddy` does not apply it either** — the
  mount spec did not change, so compose calls the container “Running” and
  leaves the old config in memory. `docker compose restart caddy` is the step
  that applies it.

Validate first: an invalid config stops the container from booting, and the
`.bak-…` file next to it is the way back (`cp` it back, restart again). Verify
both documents:

```bash
curl -s https://togence.com/en/ | grep -o '<title>[^<]*</title>'   # English title
curl -s https://togence.com/    | grep -o '<title>[^<]*</title>'   # Chinese title (unchanged)
```

## 4. Public exposure — required, not optional

The `session` cookie is `Secure` (module-auth hardcodes it). Browsers store it
only on HTTPS or `http://localhost` — **any non-localhost HTTP deployment breaks
login silently**. Public deploy therefore needs a domain + TLS terminator:

```
# Caddyfile — simplest: auto Let's Encrypt + sets X-Forwarded-Proto for you
console.example.com {
    reverse_proxy 127.0.0.1:4173
}
```

- **Who sets `X-Forwarded-Proto`**: whoever downgrades HTTPS→HTTP. Outer proxies
  (Caddy/Traefik/cloud LB) set it automatically and our nginx passes it through —
  zero config. Only if *this* nginx terminates TLS itself (`listen 443 ssl`) add
  `proxy_set_header X-Forwarded-Proto $scheme;`. Backend uses it for
  scheme-sensitive logic (cookie attrs, absolute redirect URLs like payment
  checkout).
- **Port hygiene**: publish `127.0.0.1:4173:80` (not `0.0.0.0`) so all traffic
  enters via the TLS terminator; firewall/security-group allows `443` + `22`
  only. A world-open `:4173` is a "loads fine, login dead" trap; `:3000` public
  exposes the backend unfiltered.
- **`.env` on the server**: `VITE_API_BASE=""` (baked build ARG — same-origin is
  the whole point of this topology) and `VITE_MOCK` unset/`"false"`. Cross-origin
  deployment instead needs backend CORS `Allow-Credentials` + `SameSite=None`
  (`frontend-contract.md` §8).

### Security headers (shipped by default)

The frontend nginx sets server-level `Content-Security-Policy`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and
`X-Frame-Options: DENY` on every response (`always`, so error pages carry them
too). CSP assumes the same-origin topology above:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; font-src 'self'; connect-src 'self' ${CSP_CONNECT_SRC};
media-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self';
form-action 'self'; frame-ancestors 'none'
```

- **`CSP_CONNECT_SRC`** (container env, default empty): space-separated extra
  origins appended to `connect-src`. Required whenever any browser-facing call
  leaves the origin — a cross-origin `VITE_API_BASE` deployment **and/or** a
  presigned-storage endpoint (uploads `PUT` straight to S3/MinIO from the
  browser — without listing that origin, uploads are CSP-blocked). Example:
  `CSP_CONNECT_SRC="https://api.example.com https://s3.example.com"`.
- **`script-src 'self'`** holds because the anti-FOUC theme bootstrap is an
  external file (`public/theme-init.js` → `/theme-init.js`), not inline. Keep
  it external; if it ever moves back inline, CSP needs a `'sha256-…'` pin.
- **Source maps**: `vite build` emits `*.js.map` (kept inside the image for
  debugging — `docker exec` in and read them), but nginx answers `404` for
  `*.map`, so they are never publicly served. Deliberate middle ground between
  "ship maps publicly" and "no maps anywhere".
- **HSTS** is commented out in `nginx.conf` — enable it only where TLS actually
  terminates (a TLS terminator in front means HSTS belongs there, not here).

## 5. Env reference

| Var | Where | Meaning |
|---|---|---|
| `VITE_API_BASE` | build ARG | API origin/base only — `""` = same-origin via proxy (recommended); full URL = cross-origin (needs CORS). The transport appends `/api`; never include it here |
| `VITE_MOCK` | dev/preview | `"true"` = in-process mock — never ship in a real deployment |
| `VITE_AUTH_CLOSED` | build | `"true"` = temporarily close sign-up/login: Landing hides auth CTAs, `/login` + `/register` render a maintenance notice (`AuthClosedNotice`). UI-only — the `/auth/*` endpoints are NOT blocked; pair with nginx/backend enforcement if requests must be refused. Existing sessions keep working |
| `VITE_REGISTRATION_CLOSED` | build | `"true"` = close sign-up only, login stays open: the Landing hides the sign-up entry, `/register` renders a "registration closed" notice, `/login` keeps its form. The authority on whether sign-up is open is the backend's `AUTH_REGISTRATION_OPEN` (`false` → `403 auth.REGISTRATION_CLOSED`) — the console only states it. Baked at build time |
| `SOURCE_COMMIT` | build ARG | commit sha stamped into the bundle as `__BUILD_ID__` (footer + `client-event` `buildId`); default `dev` |
| `BACKEND_UPSTREAM` | container runtime | nginx upstream `host:port`, default `backend:3000` |
| `CSP_CONNECT_SRC` | container runtime | extra `connect-src` origins (space-separated) for cross-origin API / presigned-storage endpoints; default empty = `'self'` only |
| `DATABASE_URL` | backend | the backend `.env` targets `localhost:5433` and the `saaskit-pg` container publishes host **5433** (5432 is squatted by another project on the dev box) — they agree today; if the container's published port differs, override explicitly |
| `JWT_SECRET` | backend | ≥32 chars; backend fail-fasts on dev default under `NODE_ENV=production` |
| `STORAGE_S3_*` | backend | real uploads need real object storage (dev: MinIO `saaskit-minio` :9000, bucket `saaskit-blobs`); mock S3 presigned URLs are dead endpoints. Absent → `createS3Mock` (alongside `createMockGpuProvider`/`createMockRuntimeAdapter`, wired in the backend's composition root `F:/InferenceAndTrain/src/composition/index.ts`) — the console still runs in dev without real S3/GPU, but blobs land in an in-memory Map lost on restart |
| `SMS_ALIYUN_*` | backend | real Aliyun Dysmsapi OTP channel; absent → `sms-console-dev` log stub |
| `PHONE_AUTH_ENABLED` | backend | `true` turns the phone-OTP routes on — the console's ONLY sign-in path; unset → `/api/auth/phone/*` answers `501 auth.SMS_NOT_CONFIGURED` |
| `RUNPOD_*`/`VLLM_*`/`ALIYUN_*` | backend | absent → mock providers (`createMockGpuProvider`/`createMockRuntimeAdapter`), no cloud bill |

## 6. Verification

**Cut sequence** — the gate, then the image, then the checks below:

```bash
pnpm verify                               # THE gate: check:tokens → check:design-tokens → typecheck → lint →
                                          # vitest → sync:openapi:check → check:public-rate-card →
                                          # check:gpu-bands → check:docs
pnpm check:docs                          # doc stamps + links + "a body edited without re-verifying it" — part of verify; run it on its own while editing docs
SOURCE_COMMIT=$(git rev-parse --short HEAD) docker compose build   # the RC artifact
# `pnpm build` is NOT part of verify and is NOT the RC artifact — see §7 (VITE_MOCK).
grep -r "sk-demo-" dist/assets/ || echo "bundle clean: no mock demo key"
cat dist/version.json                              # {"commit":"…","builtAt":"…"} — the build's identity, shipped inside dist/
```

```bash
docker compose config                     # validates (depends_on targets must exist)
docker compose up -d --build
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/          # 200 — SPA
curl -s http://127.0.0.1:4173/ready                                    # backend /ready passthrough (or 502 if down)
curl -s http://127.0.0.1:4173/api/orgs                                 # 401/JSON — NOT index.html
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/models     # 200 — SPA page path (no proxy collision)
curl -s http://127.0.0.1:4173/en/ | grep -o 'og:title" content="[^"]*"'   # "You pick the model, we take it from there." — en entry head
curl -s http://127.0.0.1:4173/version.json                              # {"commit":"…","builtAt":"…"} — the DEPLOYED build's identity (deploy lag is visible from outside)
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/en/login     # 200 — en SPA fallback
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/og-card-en.png # 200 — en share card
curl -sI http://127.0.0.1:4173/ | grep -i content-security-policy        # CSP header present
# maps are unserved: pick any emitted map from dist/assets/*.js.map, then
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/assets/<name>.js.map  # 404
docker compose ps                                                      # healthy ⇔ backend reachable
```

End-to-end login in a browser beats all of the above — it exercises cookie,
proxy and backend in one shot. The RC path: phone → **Send code** → without
`SMS_ALIYUN_*` the OTP only reaches the backend log (`[sms-console-dev] OTP for
…`) → a first visit answers `404 auth.USER_NOT_FOUND` → the page switches to
the register surface → **Create account** → land on `/dashboard?orgId=…` →
create an org → every org-scoped `/api/*` call must answer 200. Send-code is
rate-limited **per phone number** (`x-ratelimit-limit: 5`) — a locked number
needs a different number, not a retry.

## 7. Known gotchas (still load-bearing; origins: the 2026-09-05 real-backend integration session and the 2026-10-22 RC-cut session, git history)

- **A deployed console can lag the API by weeks, and nothing on the outside shows it.**
  2026-10-25: prod served the 2026-10-09 console build while the API had already moved
  on (the reserved purchase path needs the quote handle), and the landing still
  advertised retired capabilities (weight upload, the permanent catalog). The build
  stamp — a version.json file written into the dist by `scripts/write-version.mjs` —
  ships as a static file, so the deployed build's identity is visible from outside:
  GET /version.json answers its commit and build time. Read it before shipping and
  after any deploy. It answers **which build is live**, not **which commit the
  repo is on**: a doc- or test-only commit leaves the repo one commit ahead of
  the live build, and that gap is not drift — drift is a live build whose
  *behaviour* predates the API it talks to.
- **saaskit-pg publishes host 5433**, not 5432 (5432 is squatted by another
  project on the dev box). The backend `.env` `DATABASE_URL` points at 5433 too,
  so they agree today — re-check `docker ps` before assuming, and override
  `DATABASE_URL` if the container moved.
- **A local `pnpm build` is NOT the RC artifact.** The dev box's `.env` carries
  `VITE_MOCK="true"`, and Vite folds it into the build → the Playground chunk
  bakes the mock demo key `sk-demo-…` into the bundle. The Docker image
  excludes `.env` (`.dockerignore`), so `docker compose build` is clean — cut
  the RC through the image, or build with `VITE_MOCK=false`. Check:
  `grep -r "sk-demo-" dist/assets/` must print nothing.
- **`pnpm dev` on the backend loads no `.env`** (by design — all-mock providers),
  so phone OTP answers `501 auth.SMS_NOT_CONFIGURED` and email auth is closed:
  the console's sign-in path looks dead. Real env:
  `pnpm exec tsx --env-file=.env src/index.ts` with `PHONE_AUTH_ENABLED=true`
  in that `.env` (the phone routes are gated on it, not on the SMS provider).
- **`Secure` cookie on `http://localhost` works** (browsers treat localhost as a
  trustworthy origin) but curl/scripts must pass `Cookie: session=…` by hand —
  and any other `http://` origin silently drops it (see §4).
- **Mock S3 presigned URLs are dead** (`mock-bucket.s3.mock-region.amazonaws.com`
  — PUT always fails). Exercising the real upload flow requires MinIO +
  `STORAGE_S3_*`.
- **Never run the backend's full `pnpm test` while its `pnpm dev` is up** —
  shared lifecycle ticks turn in-flight test deployments `failed` (~10 false
  failures observed). Stop the dev server first; without PG, db suites fail by
  design (`pg-required`).
- **Backend `web/` console no longer exists** — `pnpm dev:web` is gone; this
  repo is the console. Any doc/comment still pointing at the backend's removed
  bundled web scaffold (`F:/InferenceAndTrain/web/…`) is stale.

## 8. k8s / non-Docker notes

`resolver 127.0.0.11` is Docker's embedded DNS and does not exist in k8s. If
deploying to k8s, either substitute the cluster DNS (e.g. make it
`${NGINX_RESOLVER:-127.0.0.11}` and pass the kube-dns IP), or drop the
resolver+variable entirely — a k8s Service DNS name always resolves at nginx
startup, so a plain `proxy_pass http://<svc>:3000;` regains startup-safe
behavior. In practice an Ingress usually takes over API routing and this
`location` block is replaced outright.
