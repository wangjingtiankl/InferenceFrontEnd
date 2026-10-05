---
doc-type: runbook
status: living — deployment topology; update when compose/nginx/env/auth surfaces change
paths-scope: frontend
last-verified: 2026-10-05
verified-against: 20ad41a80c8fd236274c542f7bd6dc8a990a15c7
---

# Deploy & Ops — Togence console

Scope: what the shipped image actually does, how to wire it to a real backend,
and what a public deployment requires. Dev-mode details (`pnpm dev` proxy,
`VITE_MOCK`, prod seeds) live in `frontend-quickstart.md` §1 / `mock/README.md`;
wire semantics live in `frontend-contract.md`. This doc owns the **container
topology and ops checklist**.

## 1. Topology

```
browser ──TLS──> [TLS terminator] ──HTTP──> frontend nginx :80 ──> static SPA
                                                    │
                                                    └─> 30 API prefixes ──> BACKEND_UPSTREAM (default backend:3000)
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
- **API location**: `^/(30 prefixes)(?:/|$)` — bare prefixes (`/orgs`,
  `/models?x`, `/ready`, `/health`) proxy correctly instead of falling into the
  SPA fallback.
- **Accept-based bypass**: requests with `Accept: text/html` to API prefixes are
  rewritten to `/index.html` (mirrors vite `bypassHtml`) — SPA routes colliding
  with prefixes (`/models`, `/deployments`, `/billing`, `/api-keys`,
  `/datasets`, `/training`, `/eval`, `/observability`, `/admin`) survive browser refresh.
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
# 2. pick the upstream wiring:
docker compose up -d --build                                    # backend = compose service "backend" on shared network
BACKEND_UPSTREAM=host.docker.internal:3000 docker compose up -d # backend runs on the host (pnpm dev / dist)
BACKEND_UPSTREAM=10.0.0.5:3000 docker compose up -d             # backend on another host
```

Linux + `host.docker.internal`: add `extra_hosts: ["host.docker.internal:host-gateway"]`
to the service (built-in on Docker Desktop Win/Mac). If you define a real
`backend` service in compose, restore `depends_on: { backend: { condition: service_healthy } }`.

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
| `VITE_API_BASE` | build ARG | `""` = same-origin via proxy (recommended); full URL = cross-origin (needs CORS) |
| `VITE_MOCK` | dev/preview | `"true"` = in-process mock — never ship in a real deployment |
| `VITE_DEMO` | build | `"true"` = Login pre-fills demo credentials (demo envs only, not a build secret) |
| `VITE_AUTH_CLOSED` | build | `"true"` = temporarily close sign-up/login: Landing hides auth CTAs, `/login` + `/register` render a maintenance notice (`AuthClosedNotice`). UI-only — the `/auth/*` endpoints are NOT blocked; pair with nginx/backend enforcement if requests must be refused. Existing sessions keep working |
| `SOURCE_COMMIT` | build ARG | commit sha stamped into the bundle as `__BUILD_ID__` (footer + `client-event` `buildId`); default `dev` |
| `BACKEND_UPSTREAM` | container runtime | nginx upstream `host:port`, default `backend:3000` |
| `CSP_CONNECT_SRC` | container runtime | extra `connect-src` origins (space-separated) for cross-origin API / presigned-storage endpoints; default empty = `'self'` only |
| `DATABASE_URL` | backend | `.env` default targets `localhost:5432`; the `saaskit-pg` container actually publishes host **5434** — override explicitly |
| `JWT_SECRET` | backend | ≥32 chars; backend fail-fasts on dev default under `NODE_ENV=production` |
| `STORAGE_S3_*` | backend | real uploads need real object storage (dev: MinIO `saaskit-minio` :9000, bucket `saaskit-blobs`); mock S3 presigned URLs are dead endpoints. Absent → `createS3Mock` (alongside `createMockGpuProvider`/`createMockRuntimeAdapter`, wired in the backend's composition root `F:/InferenceAndTrain/src/composition/index.ts`) — the console still runs in dev without real S3/GPU, but blobs land in an in-memory Map lost on restart |
| `SMS_ALIYUN_*` | backend | real Aliyun Dysmsapi OTP channel; absent → `sms-console-dev` log stub |
| `RUNPOD_*`/`VLLM_*`/`ALIYUN_*` | backend | absent → mock providers (`createMockGpuProvider`/`createMockRuntimeAdapter`), no cloud bill |

## 6. Verification

```bash
docker compose config                     # validates (depends_on targets must exist)
docker compose up -d --build
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/          # 200 — SPA
curl -s http://127.0.0.1:4173/ready                                    # backend /ready passthrough (or 502 if down)
curl -s http://127.0.0.1:4173/orgs                                     # 401/JSON — NOT index.html
curl -s -H 'Accept: text/html' -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/models  # 200 — SPA route survives
curl -sI http://127.0.0.1:4173/ | grep -i content-security-policy        # CSP header present
# maps are unserved: pick any emitted map from dist/assets/*.js.map, then
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/assets/<name>.js.map  # 404
docker compose ps                                                      # healthy ⇔ backend reachable
```

End-to-end login in a browser beats all of the above — it exercises cookie,
proxy and backend in one shot.

## 7. Known gotchas (still load-bearing; origin `real-backend-integration-2026-09-05.md`)

- **saaskit-pg publishes host 5434**, not 5432 (5432 is squatted by another
  project on the dev box). Backend `.env` default `DATABASE_URL` points at 5432 —
  override or you connect to the wrong database.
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
