# Worker brief — InferenceFrontEnd (Togence console)

Repo overview: Vite 6 + React 19 SPA console for Togence (LLM lifecycle: model
upload → sizing/deploy → autoscaled deployments → gateway SSE inference →
datasets/training/eval). Frontend-only: no backend, no database, no external
services. Backend lives in a separate repo (`F:/InferenceAndTrain`) and is NOT
available to you — treat `openapi.yaml` as a frozen read-only contract.
Where things live: pages in `src/pages/`, per-resource fetchers in
`src/lib/resources/*`, transport in `src/lib/api.ts` + `src/lib/transport.ts`,
state machines in `src/lib/states.ts`, nav/routing manifest in `src/lib/nav.ts`,
backend mock (dev-only) in `mock/`, i18n in `src/i18n/`.

## Setup & verification (run these, in order)

```bash
pnpm install --frozen-lockfile   # mise already pinned node 22 / pnpm 11
pnpm typecheck                   # tsc --noEmit — CI gate
pnpm build                       # also runs check:tokens guard
npx vitest run                   # ALL tests — no services required
pnpm check:docs                  # doc freshness + relative-link guard
```

Full gate = `pnpm typecheck && pnpm build && npx vitest run`.
There is no `pnpm test` / `pnpm lint` / `pnpm format` script — do not invent one.

## Service dependencies: NONE

The test suite is 100% in-process (vitest + jsdom, `mock/` fixtures). There is
no Postgres/Redis/S3 to talk to and none will be injected. Integration against
the real backend is CI's/human's job — do NOT attempt it, do NOT stand up
services, do NOT write tests that need a network or database.

## Credentials — never add secrets to this repo

Workers receive only `GH_TOKEN`. The frontend has NO payment/SMS/cloud
credentials and must never grow any. Auth is an HttpOnly `session` cookie
(control plane, via `apiFetch`) or a per-org `sk-*` key kept in sessionStorage
(gateway, via `gatewayFetch`) — both obtained at runtime, never hardcoded.
`.env` is gitignored (source of truth: `.env.example`, `VITE_API_BASE` +
`VITE_MOCK` only). If a task seems to need a secret, it is wrong: use the mock
fallback (`VITE_MOCK=true`) or stop and write BLOCKED.md.

## Hotspot files (serialize tasks that touch these)

- `pnpm-lock.yaml` — every install task rewrites it; one task at a time.
- `openapi.yaml` / `public/openapi.yaml` / `src/types/openapi.d.ts` — FROZEN,
  never hand-edit; regenerated only via `pnpm sync:openapi` (needs the backend
  repo, unavailable here). If a type is missing, extend `src/types/api.ts`
  local types instead.
- `.token-baseline.json` — token-guard baseline; never edit to make a failure
  pass (only `prebuild` maintains it).
- `src/lib/nav.ts` (`ROUTE_MANIFEST`) + `vite.config.ts` + `nginx.conf` — route
  and proxy-prefix lists must stay mirrored; add all three together.
- `src/i18n/*` locale dictionaries — zh/en parity is asserted by
  `src/i18n/locale.test.ts`; every new string needs BOTH locales.

## Hard rules (violating these gets the PR rejected)

1. Branch from `master` (never `main`). Conventional commits:
   `feat:`, `fix:`, `chore:`, `style(…):`.
2. No bare `rounded` (4px) — use `rounded-control`/`rounded-card`/`rounded-row`/
   `rounded-pill`/`rounded-md|lg|xl|2xl`.
3. No hard-coded `oklch(...)` outside `src/index.css` — use
   `bg-/text-/border-enterprise-*` tokens.
4. No Tailwind default colors (`zinc/emerald/amber/red/blue/slate/gray`) in
   `src/` — state colors via `stateBadge()`/`badge.tsx` only.
5. No `JSON.stringify` in JSX — use `JsonViewer`/`CopyableId` + `unwrap`.
6. Never bare `fetch` — `apiFetch` (cookie) or `gatewayFetch` (Bearer sk-*).
7. Never hardcode `orgId` — `useOrg().activeOrgId` / `useOrgQuery` /
   `useOrgMutation`; never hand-write `?orgId=` in links (OrgRouteGate owns it).
8. Never hand-unwrap `{data}` envelopes in pages — `apiFetch`'s `peelEnvelope`
   is the only transport transform; endpoint keyed shapes live in
   `src/lib/resources/*`.
9. Never hand-write query-key arrays — use the `*Keys` factories
   (`[domain, orgId, ...]`, orgId at index 1).
10. Never re-declare lifecycle/state unions — import from `src/lib/states.ts`.
11. Every page added = one `ROUTE_MANIFEST` entry + one `PAGES` key (tsc
    enforces the pair); mirror proxy prefixes in `vite.config.ts` + `nginx.conf`.
12. New user-visible strings go through i18n with BOTH zh and en.
13. Poll with `refetchInterval`/`pollWhile` + C1 predicates until terminal
    state — never fixed-count loops; SSE via `readSSE` AsyncGenerator.
14. Do not edit root docs' `last-verified`/`verified-against` frontmatter to
    fake freshness; only bump them together with a real doc edit (HEAD at edit
    time).
