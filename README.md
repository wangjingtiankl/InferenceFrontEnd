---
last-verified: 2026-10-25
verified-against: 08775273d0b8326056dc17b4118e007f7a39654c
---

# Togence Console

Vite 6 + React 19 SPA console for the Togence LLM lifecycle — model hub-import/versioning → reserved deploy declaration → autoscaled deployments → gateway SSE inference (Playground) → datasets/training/eval. The control-plane backend lives in a separate checkout (`../InferenceAndTrain`, port 3000); this repo consumes its `openapi.yaml` read-only.

## Commands

```bash
corepack enable && pnpm install --frozen-lockfile   # install — also enables the .githooks pre-push gate
pnpm dev                                            # Vite dev server :5173, /api + /health /ready proxied to :3000
pnpm typecheck && npx vitest run                    # type check + tests (no "test" script — run vitest via npx)
pnpm verify                                         # full pre-push gate: check:tokens + check:design-tokens + typecheck + lint + vitest + sync:openapi:check + check:public-rate-card + check:gpu-bands (needs ../InferenceAndTrain)
pnpm check:docs                                     # doc stamps + links + strike-text ban — deliberately OUTSIDE verify; run it after editing any .md
```

Backend-less mode: set `VITE_MOCK=true` in `.env` → the in-process `mock/` serves `/api`; the console signs in with phone `13900139000` and the mock's `devCode` hint. See `.env.example` for all env vars.

## Docs

| File | Contents |
|------|----------|
| `AGENTS.md` | contributor/agent guide — commands, conventions, boundaries |
| `frontend-contract.md` | wire semantics — envelopes, auth, SSE, upload, state machines |
| `DESIGN.md` | design-system tokens and named rules |
| `docs/deploy.md` | ops runbook — docker/nginx topology, env vars, gotchas |
| `docs/key-files.md` | per-file reference index |
| `demo/README.md` | demo video pipeline (isolated subproject) |
| `mock/README.md` | in-process backend mock |
