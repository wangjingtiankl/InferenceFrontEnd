---
doc-type: guide
status: living
owner: package.json
last-verified: 2026-12-24
verified-against: 546955437c39a2ec0098fb9ee8df8ccb0daba703
verified-worktree: true
watch-paths:
  - package.json
  - .env.example
  - vite.config.ts
  - src/lib/nav.ts
---

# Togence Console

Vite 6 + React 19 SPA console for the Togence LLM lifecycle — model hub-import/versioning → reserved deploy declaration → autoscaled deployments → gateway SSE inference (Playground) → datasets/training/eval. The control-plane backend lives in a separate checkout (`../InferenceAndTrain`, port 3000); this repo consumes its `openapi.yaml` read-only.

## Commands

```bash
corepack enable && pnpm install --frozen-lockfile   # install — also enables the .githooks pre-push gate
pnpm dev                                            # Vite :5173; /api + /health + /ready proxy to :3000
npx vitest run <file>                               # focused tests; there is no pnpm test script
pnpm typecheck && pnpm lint && pnpm build           # fast local gate
pnpm verify                                         # full pre-push gate; needs ../InferenceAndTrain
pnpm test:docs                                      # documentation guard regression tests
pnpm gen:adr-index                                 # regenerate the ADR index from active records
pnpm check:adr-index                               # fail if the generated ADR index is stale
pnpm check:docs                                     # required after substantive doc edits
pnpm check:docs:report                              # list governance violations without failing
```

Backend-less mode: set `VITE_MOCK=true` in `.env` → the in-process `mock/` serves `/api`; the console signs in with phone `13900139000` and the mock's `devCode` hint. See `.env.example` for `VITE_API_BASE` / `VITE_MOCK`; other `VITE_*` flags are named in `vite.config.ts` and `docs/deploy.md`.

## Docs

| File | Contents |
|------|----------|
| `AGENTS.md` | canonical agent guide — commands, architecture, irreducible traps |
| `docs/agents/` | scoped transport, product-surface, and testing priors |
| `frontend-contract.md` | wire semantics — envelopes, auth, SSE, upload, state machines |
| `docs/public-rules.md` | public landing & `/calculator` business/compliance red lines |
| `docs/deploy.md` | ops runbook — docker/nginx topology, env vars, gotchas |
| `docs/adr/` | frontend decision records |
| `.claude/skills/delete-comment/SKILL.md` | repeatable `/delete-comment` audit workflow |
| `demo/README.md` | demo video pipeline (isolated subproject) |
| `mock/README.md` | in-process backend mock |
