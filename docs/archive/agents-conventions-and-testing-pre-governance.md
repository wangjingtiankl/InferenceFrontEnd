---
doc-type: archive
status: point-in-time — pre-Phase-3 governance original
archived-from: docs/agents/conventions-and-testing.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---


# Conventions detail, tooling, testing

## Mechanical owners

- Token drift: `pnpm check:tokens` + `pnpm check:design-tokens`; design source is `src/index.css` / `tailwind.config.js`.
- Routing and proxy parity: `src/lib/nav.ts`, `src/App.tsx`, `src/lib/nav.test.ts`, `src/edge-contract.test.ts`.
- Transport, wire, org, query-key, and storage-key boundaries: `transport.contract.test.ts`, `wire-contract.ts`, `resource-boundary.test.ts`.
- Locale parity, static keys, count keys, dead keys, and operator isolation: `src/i18n/*.test.ts`.
- File-size exceptions: `.oxlintrc.json`; do not add prose exemptions.
- Release traps: `scripts/release-contract.test.mjs`.
- Agent-context budget: `scripts/check-agent-context.mjs` + `.github/workflows/agent-context.yml`.

## UX patterns

- List pages: `BlueprintShell` + `PageHeader` (`titleKey`/`descriptionKey`, count `Badge` + primary `Button` in `actions`) + collapsible create panel. Async trio: `ListSkeleton` → `ListError` (`formatApiError`, `onRetry={refetch}`) → `EmptyState`/`ListEmpty` (`variant="filtered"` + `onClearFilters`).
- No-org branch: `useOrgGuard({titleKey, descKey})` + `openOrgPicker()` (`src/components/OrgGuard.tsx`); never hand-rolled.
- Detail pages: breadcrumb back-link, `DetailList`, `CopyableId`. Destructive/billing/permission actions use `ConfirmDialog`.
- Actions use `Button`; state controls keep a native `<button>` with ARIA (`aria-pressed`; `role="tab"` + `aria-selected` + roving tabindex; `role="radio"`/`"switch"` + `aria-checked`).

## React decisions

- Memo identity follows react-i18next's rebound `t`, not `i18n.language`: ADR-0214.
- Modal refs update after commit, not during render: ADR-0295.
- Memoized empty collections use module-level constants: ADR-0335 and ADR-0460.
- `AuthSplitLayout` keeps a deliberate lifecycle subset: ADR-0209.

## Tooling

- pnpm 11 / Node 22 are pinned by `.agent/mise.toml`; oxlint is the only linter and there is no formatter.
- CI runs the agent-context budget guard. `.githooks/pre-push` runs `pnpm verify`; the full gate needs `../InferenceAndTrain` for OpenAPI/rate-card/GPU-band drift.
- `pnpm sync:openapi` reads the sibling backend spec (override with `BACKEND_ROOT`) and regenerates the root/public specs plus types.
- Generator changes land in the backend repo as their own commit; the console regenerates artifacts.

## Docs

`pnpm check:docs` owns stamps, links, current-truth wording, and working-tree freshness. Put non-obvious decisions in `docs/adr/`; keep history out of current-state docs.

## Testing

- Vitest + jsdom, config in `vite.config.ts`; includes `src/**/*.test.ts(x)` and `mock/**/*.test.ts`. There is no `test` script: use `npx vitest run [file]`.
- Use `describe`/`it`/`expect` only, explicit `vitest` imports, co-located `*.test.ts(x)`, and the shared harnesses in `src/test/*` and `mock/testkit.ts`.
- Load-bearing coverage: transport/resource/wire/edge contracts; request policy, SSE, gateway, keyset/state/nav/storage/session; i18n; confirmation, audit, notifications, badge; sovereignty, estimate, eval, and presign guards.
- Backend-less mode: `VITE_MOCK="true"` serves `/api` in-process; sign in with phone `13900139000` and the mock's `devCode` (`mock/README.md`).
