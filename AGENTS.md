---
doc-type: guide
status: living
owner: scripts/check-agent-context.mjs
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
verified-worktree: true
watch-paths:
  - package.json
  - src/lib/nav.ts
  - docs/agents/**
  - scripts/check-agent-context.mjs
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

Node 22 / pnpm 11 are pinned by `.agent/mise.toml`. CI runs the agent-context budget guard; the full gate remains pre-push because OpenAPI/rate-card checks need the sibling backend.

## Architecture map

- `src/main.tsx` → `src/App.tsx`; routes/nav come from `src/lib/nav.ts`.
- `src/lib/api.ts` + `transport.ts` own dual auth, URL joining, envelopes, SSE; `src/lib/resources/*` owns endpoint shapes and query-key factories.
- `src/lib/queries.ts` injects org scope; `src/stores/*` holds session/org/locale only. TanStack Query owns server data.
- `src/pages/*` are route surfaces; `src/components/*` shared UI; `src/i18n` + `src/locales` zh/en copy.
- `src/types/openapi.d.ts` is generated; `src/test/*` + `mock/*` are the in-process harness.
- `scripts/*` owns deterministic gates; use the file tree for the detailed layout.

## Scoped priors

Read only the matching guide: transport/org/errors → `docs/agents/transport-and-org.md`; product surfaces → `docs/agents/product-surfaces.md`; tokens/routing/UX/i18n/testing/tooling → `docs/agents/conventions-and-testing.md`; deploy/nginx → `docs/deploy.md`; decisions → `docs/adr/`.

## Irreducible traps

- Tenant UI and request bodies never expose GPU type/count, cards, band rungs, rates, or measured cost; price classes are opaque.
- `OrgRouteGate` owns page `?orgId=`; resource modules own wire digging. Do not add heuristic envelope unwrapping.
- Comments are ratcheted by `pnpm check:comments`; put decisions in ADRs, not new prose comments.
