---
doc-type: runbook
status: living
owner: scripts/release-console.mjs
---

# Deploy and operations

Only external/out-of-repo facts and non-obvious operational traps live here. Container, proxy, and release mechanics are owned by `Dockerfile`, `nginx.conf`, `docker-compose.yml`, and `scripts/release-console.mjs`.

## Local full-stack trap

- Backend `pnpm dev` loads no `.env`, so phone auth is off and login appears broken. Start the backend with its env-file entrypoint and `PHONE_AUTH_ENABLED=true`. Without `SMS_ALIYUN_*`, OTP is printed only in the backend server log.
- Backend mock S3 presigned URLs are unreachable; use MinIO or real S3 to test uploads.
- Do not run the backend's full test suite while its dev server is running; shared lifecycle ticks cause false failures.

## Production release & edge (cross-repo)

- `scripts/release-console.mjs` is dry-run by default; pass `--apply` to release. Production build flags live inside the script (`VITE_MOCK=false`, `VITE_AUTH_CLOSED=false`, `VITE_REGISTRATION_CLOSED=true`).
- Production edge uses the sibling backend repo's `deploy/Caddyfile.prod`, not this repo's `nginx.conf`. Assets are baked at `/console`; `/en/*` must serve `/en/index.html` and `/en` redirects `308` to `/en/` (guarded by `src/edge-contract.test.ts` and the backend Caddy test).
- Updating the Caddyfile in prod: edit the backend repo, validate inside the running Caddy container, back up, overwrite **in place**, and restart Caddy.
  - Do **not** use `mv` (read-only bind mount inode).
  - Do **not** use `caddy reload` (`admin off`).
  - Do **not** use `docker compose up -d --no-deps caddy` alone (unchanged mount leaves old config in memory).

## Runtime & security gotchas

- Session cookie is `Secure`; any non-localhost HTTP origin silently breaks login. Terminate TLS outside and never expose backend `:3000`.
- Keep `public/theme-init.js` external; moving it inline requires a CSP hash.
- A local `pnpm build` can bake `VITE_MOCK=true` from `.env` (Docker excludes `.env`). Always verify emitted bundles contain no `sk-demo-` key and check `/version.json` for the live commit.
- The build emits no source maps (`sourcemap: false` in `vite.config.ts`); `scripts/release-console.mjs` fails the release if `dist/` contains any `.map` file, and nginx returns 404 for `*.map` as defence in depth.
- Inside the frontend container, healthchecks must use `127.0.0.1` (not `localhost`) against `/ready`.
- For k8s, replace Docker's `127.0.0.11` resolver with cluster DNS or a plain Service `proxy_pass`.
