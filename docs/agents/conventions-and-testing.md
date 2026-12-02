---
last-verified: 2026-12-02
verified-against: e554d7f615c86f344939c4e2ab2879119762a153
agent-audience: context
---

# Conventions detail, tooling, testing

## Design tokens
Source of truth `src/index.css` (+ `src/styles/{fonts,motion,late}.css`; import order in `src/main.tsx` is cascade order); `tailwind.config.js` maps to utilities. `pnpm check:tokens` ratchets against `.token-baseline.json` over `src/**/*.ts(x)` only. The baseline only ratchets up; to lower it, delete or hand-edit the file (`--update-baseline` only acts on the FAIL branch).

| Guard | Rule |
|---|---|
| `bareRounded` | No bare `rounded`. Use `rounded-control` / `rounded-card` / `rounded-row` / `rounded-pill` / `rounded-full` |
| `oklch` | No hard-coded `oklch(`; use `bg|text|border-enterprise-*` |
| `tailwind` | No default palette (`zinc-*`, `red-*` …); state colours via `stateBadge()` / `ui/badge.tsx` |
| `jsonStringify` | No raw JSON in JSX; use `JsonViewer` / `CopyableId` / `unwrap` helpers |
| `hex` | No raw `#rrggbb` in TS/TSX |

## Routing
Every page is `lazy(...)`; `PAGES: Record<NavPath, …>` makes `tsc` fail if a manifest entry lacks a page. Index routes are generated from `ROUTE_MANIFEST`; detail routes (`*/:id`) are handwritten. `withSuspense` wraps in `RouteErrorBoundary` outside `Suspense`. `*` → in-console `NotFound`. Public language switch is real navigation (`/en/*`); console language is preference-driven.

## UX patterns
- List pages: `BlueprintShell` + `PageHeader` (`titleKey`/`descriptionKey`, count `Badge` + primary `Button` in `actions`) + collapsible create panel. Async trio: `ListSkeleton` → `ListError` (`formatApiError`, `onRetry={refetch}`) → `EmptyState`/`ListEmpty` (`variant="filtered"` + `onClearFilters`).
- No-org branch: `useOrgGuard({titleKey, descKey})` + `openOrgPicker()` (`src/components/OrgGuard.tsx`); never hand-rolled.
- Detail pages: breadcrumb back-link, `DetailList`, `CopyableId`. Destructive/billing/permission actions use `ConfirmDialog`.
- Actions use `Button`; **state controls keep a native `<button>`** with ARIA (`aria-pressed` toggle chip; `role="tab"` + `aria-selected` + roving tabindex; `role="radio"`/`"switch"` + `aria-checked`).

## i18n
One key per surface namespace; counts via `{{count}}` in a single key. Plural suffixes (`_one`/`_other`) only where wording really differs. zh and en keep identical key sets and no empty values — public books **and** `operator.{zh,en}.json`.

## React hooks pitfalls
- Never `?? []` inline into a `useMemo` dep: use a module-level constant (`NO_DEPLOYMENTS`, …).
- react-i18next rebinds `t` on language change, so `t` alone is the memo trigger (not `i18n.language`).
- The late ref read in `ui/modal.tsx` cleanup is deliberate.

## File size and known exceptions
`max-lines: 500` is an oxlint **warn**. Intentional overflows: `mock/contract-reserved.test.ts`, `mock/rows.ts`, `src/components/closedLoop/render.ts`, `src/components/ClosedLoopFigure.tsx` — each is one cohesive unit. `AuthSplitLayout.tsx` keeps its own deployment-state set for animation timing; do not "fix" it.

## Tooling
- pnpm (lockfile v9), Node ≥22 (`.agent/mise.toml` pins node 22 / pnpm 11); no `packageManager`/`engines` — use `corepack enable`. `pnpm-workspace.yaml` is policy only (no packages).
- oxlint only (no ESLint/Prettier/Biome); correctness = error, react-strictness + `max-lines` = warn. `scripts/check-comments.mjs` is the one custom gate.
- No CI; `.githooks/pre-push` runs `pnpm verify` (installed by `prepare`; manual: `git config core.hooksPath .githooks`).
- `pnpm sync:openapi` reads `../InferenceAndTrain/docs/openapi.yaml` (override `BACKEND_ROOT`) and needs network (`npx openapi-typescript`, not a devDependency).
- Backend boundary: a generator change (`scripts/gpu-band-rates.ts`, `scripts/public-rate-card.ts`) lands in the backend repo as its own commit; the console regenerates its artifact.
- Edge contract: `src/edge-contract.test.ts` pins nginx ↔ vite proxy (proxied locations exactly `api|health|ready`, boundary-anchored dev keys so `/api-keys` is not swallowed, `index.html` no-cache, `/assets/` immutable only there). Change `nginx.conf`, `vite.config.ts` and that suite together.

## Docs as prompt surface
Root `*.md`, `docs/*.md`, `mock/*.md` carry `last-verified` / `verified-against` frontmatter (bump both on substantive edits; `verified-against` = HEAD at edit time). `pnpm check:docs` (in `verify`) **fails on**: non-40-hex or non-ancestor stamp, broken link, strike-through without `status:`, or a body edited without re-verifying. It **warns** on stamps >5 commits behind and missing repo paths. `paths-scope: backend` demotes unresolved paths to info; `paths-retired:` lists deliberately named dead paths. State only what is true today.

## Testing
- Vitest + jsdom, config inlined in `vite.config.ts`; `globals:true`, includes `src/**/*.test.ts(x)` and `mock/**/*.test.ts`. No `setupFiles`, coverage, app e2e, @testing-library or msw. There is no `test` script: `npx vitest run [file]`.
- Conventions: `describe`/`it`/`expect` only (no `test()`, `.each`, `.skip`, `.only`); import explicitly from `vitest`; suite names / ADR refs identify the incident they guard; co-locate; filename must end `.test.ts(x)`.
- Harnesses (one implementation each, no suite-local copies): `src/test/testkit.tsx` (`renderHook`, `flush`, `seedOrg`, `makeQueryClient`, `withQueryClient`, `ORG`, …); `src/test/fetch-stub.ts` (`stubFetch`, `mockFetchJson`, `FakeXHR`, `sseResponse`, …); `mock/testkit.ts` (`call`, `callAsync`, `dig`, `makeDb`/`setNow`, `demoCookie`, …).
- Load-bearing suites (do not weaken): `transport.contract.test.ts`; `mock/contract-*.test.ts`; `api.sse.test.ts` + `mock/gateway.test.ts`; `request-policy.test.ts` (exactly one retry); `keyset-walk.test.ts` + `useInferenceLines.test.tsx`; `use-open-on.test.ts`; `mock/machines.test.ts`; `src/i18n/*.test.ts` (locale parity, count keys, key-exists, dead-keys, operator isolation); `nav.test.ts`; `confirm-dialog.test.tsx`; `Audit.test.tsx`; `notifications.test.tsx`; `sovereignty-claims.test.ts`; `edge-contract.test.ts`; `estimate-measured-claim.test.ts`; `presign-download.test.ts`; `evalCharge.test.ts`; `useStateCountProbes.test.tsx`; `ui/badge.test.ts`; `training-detail-resume.test.tsx`; `stores/org.test.ts`.
- Non-vitest guards: `check-comments`, `check-tokens`, `check-design-tokens`, `check-docs`, `sync-openapi --check`, `tsc --noEmit`, oxlint.
- Backend-less: `VITE_MOCK="true"` serves `/api` in-process; sign in with phone `13900139000` + the mock's `devCode` (see `mock/README.md` §Demo data). `frontend-postman.json` mirrors console request bodies; its email Register/Login calls work only against the mock (real backend: `501 auth.EMAIL_AUTH_DISABLED`).
