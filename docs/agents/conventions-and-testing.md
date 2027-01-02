---
doc-type: guide
status: living
owner: scripts/
trigger: changing UX patterns, React memo/ref logic, CI, test harnesses, file-size exceptions, or repo gates
---

# Conventions, tooling, testing

## UX & React traps

- List pages: `BlueprintShell` + `PageHeader` + collapsible create panel; async trio is skeleton → `ListError` with retry → empty/filtered state.
- No-org branch: `useOrgGuard` + `openOrgPicker`; never hand-roll.
- Detail pages: breadcrumb back-link, `DetailList`, `CopyableId`; destructive/billing/permission actions use `ConfirmDialog` (rules in [frontend-contract.md](../../frontend-contract.md)).
- Actions use `Button`; state controls keep native buttons with ARIA pressed/tab/radio/switch semantics.
- Public landing and `/calculator` business/compliance red lines: [public-rules.md](../public-rules.md).
- Memo identity follows react-i18next's rebound `t`, not `i18n.language` (ADR-0585).
- Modal refs update after commit, not during render (ADR-0599).
- Memoized empty collections use module identities (ADR-0605, ADR-0626).
- `AuthSplitLayout` keeps a deliberate lifecycle subset (ADR-0584).

## Tooling & CI traps

- oxlint is the only linter and there is no formatter; file-size exceptions live in `.oxlintrc.json` (never add prose exemptions).
- Tokens: `pnpm check:tokens`; source is `src/index.css` / `tailwind.config.js` (landing overrides live in `src/styles/late.css`).
- `.githooks/pre-push` runs `pnpm verify`, which needs `../InferenceAndTrain` for OpenAPI, rate-card, and GPU-band drift checks. CI (`repo-guards`) runs backend-less context/docs/ADR guards.
- `pnpm sync:openapi` reads the sibling spec and regenerates root/public specs plus types; generator changes land in the backend.
- `pnpm check:docs` checks metadata, broken links, referenced paths, optional non-glob `watch-paths` existence, budgets, strike markup, and ADR index integrity (no commit-SHA stamps).
- Test runner is Vitest + jsdom (`vite.config.ts`). There is no `test` script: run `npx vitest run [file]`, use explicit `vitest` imports, and reuse `src/test/*` / `mock/testkit.ts`.
