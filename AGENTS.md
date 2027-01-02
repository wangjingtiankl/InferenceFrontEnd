---
doc-type: guide
status: living
owner: scripts/check-agent-context.mjs
agent-audience: context
paths-scope: backend
---

# Repository Guidelines

## Start here

Togence console: Vite 6 + React 19 + TypeScript SPA for model hub → reserved deploy → autoscaled deployments → gateway SSE/Playground → datasets/training/eval.

This repo owns the console only. Never edit `../InferenceAndTrain` or generated OpenAPI artifacts; run `pnpm sync:openapi` when the backend spec changes.

## Fast feedback

```bash
npx vitest run <file>   # single suite; there is no pnpm test script
pnpm typecheck          # src + node config
pnpm lint               # comment ratchet + oxlint
pnpm build              # token gate + tsc + Vite + version
pnpm verify             # full pre-push gate; needs ../InferenceAndTrain
```

Node 22 / pnpm 11 are pinned by `.agent/mise.toml`. CI runs docs and agent-context guards; the full gate remains pre-push because OpenAPI/rate-card checks need the sibling backend.

## Architecture map

- `src/main.tsx` → `src/App.tsx`; routes/nav come from `src/lib/nav.ts`.
- `src/lib/api.ts` + `transport.ts` own dual auth, URL joining, envelopes, SSE; `src/lib/resources/*` owns endpoint shapes and query-key factories.
- `src/lib/queries.ts` injects org scope; `src/stores/*` holds session/org/locale only. TanStack Query owns server data.
- `src/pages/*` are route surfaces; `src/components/*` shared UI; `src/i18n` + `src/locales` zh/en copy.
- `src/types/openapi.d.ts` is generated; `src/test/*` + `mock/*` are the in-process harness.
- `scripts/*` owns deterministic gates; use the file tree for the detailed layout.

## Scoped priors

Read only the matching guide: transport/org/errors/product promises → `frontend-contract.md`; public landing & `/calculator` red lines → `docs/public-rules.md`; UX/React/testing/tooling → `docs/agents/conventions-and-testing.md`; deploy/nginx/Caddy → `docs/deploy.md`; mock/demo → `mock/README.md`, `demo/README.md`; decisions → `docs/adr/`.

## Irreducible traps

- Tenant UI and request bodies never expose GPU type/count, cards, band rungs, rates, or measured cost; price classes are opaque.
- `OrgRouteGate` owns page `?orgId=`; resource modules own wire digging. Do not add heuristic envelope unwrapping.
- Comments are ratcheted by `pnpm check:comments`; put decisions in ADRs, not new prose comments.

## Docs policy

- Code and tests are truth; docs hold only what code alone cannot show (cross-repo/runtime premises, negative constraints, compliance red lines).
- Prefer executable checks over prose rules; keep one source of truth per constraint.
- `check:docs` enforces structural integrity (links, paths, budgets, ADR index), not SHA freshness stamps; history lives in git.
