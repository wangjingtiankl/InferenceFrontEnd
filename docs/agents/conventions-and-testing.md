---
doc-type: guide
status: living
owner: scripts/
last-verified: 2026-12-17
verified-against: b5f0f16f29ff124376fba2543148261d3a21fa2f
verified-worktree: true
watch-paths:
  - package.json
  - vite.config.ts
  - .oxlintrc.json
  - scripts/**
  - src/test/**
  - mock/testkit.ts
  - .github/workflows/**
trigger: changing tooling, CI, test harnesses, file-size exceptions, or repository gates
---

# Conventions, tooling, testing

## Mechanical owners

- Tokens: `pnpm check:tokens`; source is `src/index.css` / `tailwind.config.js` (landing overrides live in `src/styles/late.css`).
- Routing/proxy parity: `src/lib/nav.ts`, `src/App.tsx`, `nav.test.ts`, `edge-contract.test.ts`.
- Transport/wire/org/query-key/storage boundaries: transport, wire-contract, and resource-boundary tests.
- Locale parity, static/count/dead keys, operator isolation: `src/i18n/*.test.ts`.
- File-size exceptions: `.oxlintrc.json`; never add prose exemptions.
- Release traps: `scripts/release-contract.test.mjs`.
- Agent context and docs governance: `scripts/check-agent-context.mjs`, `scripts/check-docs.mjs`, and `repo-guards` CI.

## UX patterns

- List pages: `BlueprintShell` + `PageHeader` + collapsible create panel; async trio is skeleton → `ListError` with retry → empty/filtered state.
- No-org branch: `useOrgGuard` + `openOrgPicker`; never hand-roll.
- Detail pages: breadcrumb back-link, `DetailList`, `CopyableId`; destructive/billing/permission actions use `ConfirmDialog`.
- Public landing and `/calculator` business/compliance red lines: [public-rules.md](../public-rules.md).
- Actions use `Button`; state controls keep native buttons with ARIA pressed/tab/radio/switch semantics.

## React decisions

- Memo identity follows react-i18next's rebound `t`, not `i18n.language` (ADR-0585).
- Modal refs update after commit, not during render (ADR-0599).
- Memoized empty collections use module identities (ADR-0605, ADR-0626).
- `AuthSplitLayout` keeps a deliberate lifecycle subset (ADR-0584).

## Tooling and docs

- pnpm 11 / Node 22 are pinned by `.agent/mise.toml`; oxlint is the only linter and there is no formatter.
- `.githooks/pre-push` runs `pnpm verify`; the full gate needs `../InferenceAndTrain` for OpenAPI/rate-card/GPU-band drift. `repo-guards` CI runs backend-less context/docs guards.
- `repo-guards` checks out full history (`fetch-depth: 0` in `.github/workflows/agent-context.yml`) because `check:docs` verifies `verified-against` stamps with `git merge-base`; the checkout shallow default breaks every stamp.
- `pnpm sync:openapi` reads the sibling spec and regenerates root/public specs plus types. Generator changes land in the backend; the console regenerates.
- `pnpm check:docs` owns stamps, links, current-truth wording, watch-path freshness, and budgets. Put non-obvious decisions in ADRs and history in `docs/archive/`.

## Testing

- Vitest + jsdom, configured in `vite.config.ts`; includes `src/**/*.test.ts(x)` and `mock/**/*.test.ts`. There is no `test` script: use `npx vitest run [file]`.
- Use `describe`/`it`/`expect`, explicit `vitest` imports, co-located tests, and shared harnesses in `src/test/*` / `mock/testkit.ts`.
- Load-bearing coverage: transport/resource/wire/edge contracts; request policy, SSE, gateway, keyset/state/nav/storage/session; i18n; confirmation, audit, notifications, badges; sovereignty, estimates, eval, presign.
- Backend-less mode: `VITE_MOCK=true`; sign in with phone `13900139000` and the mock `devCode` (`mock/README.md`).
