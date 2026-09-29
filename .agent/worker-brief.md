# Worker brief — InferenceFrontEnd (Togence console)

Everything you need lives in `AGENTS.md` (repo root) — read it first: project
overview, commands, design constraints, architecture/boundaries, test setup.
This file only adds worker-workflow rules on top of it.

## Setup & verification

```bash
pnpm install --frozen-lockfile   # node 22 / pnpm 11 already pinned (mise)
pnpm typecheck && pnpm build && npx vitest run   # full CI gate
pnpm check:docs                  # doc freshness + relative-link guard
```

There is no `pnpm test` / `pnpm lint` / `pnpm format` script — do not invent one.

## Worker-workflow rules (beyond AGENTS.md)

- Service dependencies: NONE. The suite is 100% in-process (vitest + jsdom,
  `mock/` fixtures). Do not stand up Postgres/Redis/S3 and do not write tests
  that need a network or database — real-backend integration is CI's/human's job.
- Workers receive only `GH_TOKEN`. This repo must never grow payment/SMS/cloud
  credentials. If a task seems to need a secret, it is wrong: use the mock
  fallback (`VITE_MOCK=true`) or stop and write `BLOCKED.md`.
- Serialize tasks that touch `pnpm-lock.yaml` — every install rewrites it.
