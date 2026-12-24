---
doc-type: runbook
status: living
owner: scripts/release-console.mjs
last-verified: 2026-12-24
verified-against: 546955437c39a2ec0098fb9ee8df8ccb0daba703
watch-paths:
  - Dockerfile
  - docker-compose.yml
  - nginx.conf
  - .env.example
  - .dockerignore
  - vite.config.ts
  - scripts/release-console.mjs
  - scripts/write-version.mjs
  - src/edge-contract.test.ts
  - src/lib/publicLocale.ts
  - public/theme-init.js
trigger: changing run modes, container/proxy topology, env, auth exposure, release flow, or production edge behavior
---

# Deploy and operations

Run the console in one of three modes. Wire semantics live in `frontend-contract.md`; mock seeds and deviations live in `mock/README.md`.

## 1. Run modes

**Production:** `https://togence.com`, real providers and billing. Login is phone OTP. `GET /ready` must answer `{"status":"ok"}`.

**Local full stack:** run the backend in `InferenceAndTrain` with PG, then `VITE_MOCK=false pnpm dev` here. Vite proxies `/api`, `/health`, and `/ready` to `:3000`, keeping cookie auth same-origin. Real presigned uploads require real S3/MinIO; the backend storage mock's URLs are not reachable.

**Embedded mock:** `VITE_MOCK=true pnpm dev`. The banner prints demo access; sign in with phone `13900139000` and the displayed `devCode`. Every page is clickable without a backend. See `mock/README.md` for triggers.

Backend `pnpm dev` loads no `.env`, so phone auth is off and the console appears unable to log in. For a real local backend use its env-file entrypoint with `PHONE_AUTH_ENABLED=true`. Without `SMS_ALIYUN_*`, the OTP is printed only in the backend server log; it is not returned to the browser.

## 2. Topology and container

```text
browser → TLS terminator → frontend nginx :80 → static SPA
                                  │
                                  └→ /api/* + /health + /ready → BACKEND_UPSTREAM
                                                                 └→ PG / S3 / GPU
```

Control-plane requests carry the HttpOnly `session` cookie; `/v1/*` carries `Authorization: Bearer sk-*`. Gateway `model` is the deployment name.

`Dockerfile` builds with Node 22/pnpm and serves `dist/` with nginx. `nginx.conf` is templated; only `${BACKEND_UPSTREAM}` is substituted at container start.

- `BACKEND_UPSTREAM` defaults to `backend:3000` and is runtime-only.
- Docker DNS (`resolver 127.0.0.11`) resolves the upstream at request time, so nginx can start before the backend; an unresolved upstream returns `502`.
- API location is boundary-anchored on `api|health|ready`; page routes such as `/models` remain SPA routes.
- English ships as `dist/en/index.html`; `/en/*` must serve that document, and `/en` redirects to `/en/`.
- SSE requires `proxy_buffering off`, `proxy_cache off`, and a long read timeout. Any outer proxy must also avoid buffering.
- Healthcheck calls `/ready` through the proxy, so unhealthy means the backend is unreachable. Use `127.0.0.1`, not `localhost`, inside the container.

## 3. Compose deploy

```bash
docker compose up -d --build
BACKEND_UPSTREAM=host.docker.internal:3000 docker compose up -d
```

On Linux, add `host.docker.internal:host-gateway` to `extra_hosts` when using the host backend. If compose defines a real backend service, restore its health-based `depends_on`.

## 4. Scripted production release

`scripts/release-console.mjs` is dry-run by default:

```bash
node scripts/release-console.mjs
node scripts/release-console.mjs --apply
node scripts/release-console.mjs --apply --flag VITE_REGISTRATION_CLOSED=false
```

The applied sequence is: clean tree at the intended commit → `pnpm verify` → production build → verify `dist/version.json`, absence of the mock demo key, and absence of `*.map` files → copy assets → tag the current Caddy image for rollback → replace `/console/*` → restart only Caddy → verify the live version.json and `/ready`.

Production flags live in the script: `VITE_MOCK=false`, `VITE_AUTH_CLOSED=false`, `VITE_REGISTRATION_CLOSED=true`. Change and commit them there rather than relying on an ad-hoc CLI flag.

Rollback:

```bash
ssh <host> 'docker tag prod-caddy:rollback-<ts> prod-caddy:latest && cd <prod-dir> && docker compose up -d --no-deps caddy'
```

`--no-deps` prevents compose from recreating the backend. The script does not touch backend image/config, remote `.env`, or Caddyfile.

## 5. Production edge and English entry

Production uses the backend repo's `deploy/Caddyfile.prod`, not this repo's nginx. The console is baked at `/console`. The edge must serve the English document for `/en/*`:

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

Without this handler, the catch-all serves the Chinese document at English URLs. Both nginx and Caddy are guarded by `src/edge-contract.test.ts` and the backend Caddy proxy-table test.

To change the production edge, edit the backend repo, validate the new file inside the running Caddy container, back up the old file, overwrite it in place, and restart Caddy. Do not use `mv` (read-only bind mount inode), `caddy reload` (`admin off`), or `docker compose up -d --no-deps caddy` alone (unchanged mount leaves old config in memory). Restore the backup and restart if validation or boot fails.

## 6. Public exposure and security

The session cookie is `Secure`; any non-localhost HTTP origin silently breaks login. Terminate TLS, publish nginx only on loopback, and expose `443`/`22`. Never expose backend `:3000` directly.

The frontend sends CSP, `nosniff`, Referrer-Policy, Permissions-Policy, and `X-Frame-Options: DENY` on every response. CSP assumes same-origin API and storage unless `CSP_CONNECT_SRC` lists extra origins.

- `CSP_CONNECT_SRC` is a space-separated runtime list for cross-origin API and presigned upload endpoints.
- Keep the anti-FOUC theme bootstrap external (`public/theme-init.js`); moving it inline requires a CSP hash.
- The build emits no source maps (sourcemap disabled in `vite.config.ts`), so no `*.map` is packaged into the public image; nginx also returns 404 for `*.map` as defence in depth. `scripts/release-console.mjs` fails the release if `dist/` contains any `.map` file.
- HSTS belongs at the TLS terminator; enable it there, not on an HTTP-only nginx.

## 7. Environment reference

| Variable | Stage | Meaning |
|---|---|---|
| `VITE_API_BASE` | build | Origin/base only; empty means same-origin. Transport appends `/api`; never include it here. |
| `VITE_MOCK` | dev/preview | In-process mock; never ship true. |
| `VITE_AUTH_CLOSED` | build | Closes login and sign-up UI. It does not block backend auth endpoints. |
| `VITE_REGISTRATION_CLOSED` | build | Closes sign-up UI only. Backend `AUTH_REGISTRATION_OPEN` remains authoritative. |
| `SOURCE_COMMIT` | build | Commit stamped into `dist/version.json` and client-event `appVersion`. |
| `BACKEND_UPSTREAM` | runtime | nginx upstream `host:port`. |
| `CSP_CONNECT_SRC` | runtime | Extra browser connection origins. |
| `DATABASE_URL` | backend | Local PG publishes host `5433`; verify with `docker ps`. |
| `JWT_SECRET` | backend | At least 32 characters; production rejects the dev default. |
| `STORAGE_S3_*` | backend | Required for real presigned uploads; absent uses volatile in-memory storage. |
| `SMS_ALIYUN_*` | backend | Real OTP channel; absent uses the non-production server-log stub. |
| `PHONE_AUTH_ENABLED` | backend | Enables the console's phone-auth routes. |
| `RUNPOD_*` / `VLLM_*` / `ALIYUN_*` | backend | Absent values select mock providers. |

## 8. Verification and handoff

```bash
pnpm verify
SOURCE_COMMIT=$(git rev-parse --short HEAD) docker compose build
grep -r "sk-demo-" dist/assets/ || echo "bundle clean"
cat dist/version.json
docker compose config
docker compose up -d --build
curl -s http://127.0.0.1:4173/ready
curl -s http://127.0.0.1:4173/api/orgs
curl -s http://127.0.0.1:4173/models
curl -s http://127.0.0.1:4173/en/ | grep -o '<title>[^<]*</title>'
curl -s http://127.0.0.1:4173/version.json
docker compose ps
```

Also verify CSP headers, English login fallback, the English share card, and that `/assets/*.js.map` returns 404. A browser login exercises cookie, proxy, OTP, org creation, and scoped API calls in one path.

## 9. Load-bearing gotchas

- GET /version.json identifies the live build, not the current checkout. A docs-only commit may be ahead without behavioural drift.
- A local `pnpm build` can bake `VITE_MOCK=true` from the dev `.env`; the Docker build excludes `.env`. Always scan the bundle for the mock key.
- Backend mock S3 presigned URLs are dead; use MinIO/real S3 for upload testing.
- Do not run the backend's full test suite while its dev server is running; shared lifecycle ticks cause false failures.
- For k8s, replace Docker's `127.0.0.11` resolver with cluster DNS or use a plain Service `proxy_pass`; an Ingress may own API routing entirely.
