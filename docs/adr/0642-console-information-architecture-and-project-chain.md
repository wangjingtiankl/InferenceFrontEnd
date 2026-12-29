---
status: accepted
date: 2026-12-29
---

# Frontend ADR-0642: Six-entry console navigation and the attributed project chain

## Context

The console exposed fifteen peer routes grouped by tooling era, so the primary
jobs — workbench, projects, models, datasets, online services, billing — were
split across groups and the mobile bar. Project pages listed attributed
deployments and evals but no training chain, and the delivery picker offered
unattributed deployments and reports. The approved five-screen redesign needs
a stable primary navigation, a workbench that separates first-run from
returning organizations, and a project view that chains data, training,
same-question eval, and go-live only along real API attribution.

## Decision

- **Six primary entries lead the manifest.** `src/lib/nav.ts` orders
  `/dashboard`, `/projects`, `/models`, `/datasets`, `/deployments`, `/billing`
  as the `primary` group; `PRIMARY_NAV` and the mobile primary bar are that
  group. Training, eval, playground, API keys, observability, notifications,
  audit, members, and contracts remain routes (deep links and the command
  palette unchanged) grouped as sub-navigation: training & eval, integrate &
  test, observe & records, and settings. No route is removed or renamed.
- **The workbench derives its next step from real counts.** `deriveNextStep`
  in `src/pages/dashboard/nextStep.ts` reads model, dataset, training, eval,
  and deployment counts and returns one next action, including direct base
  deployment when a usable version exists but no dataset does. The strip
  renders only once every count query has settled without error, so a new
  organization is never inferred from loading or failed states.
- **Project chain uses server attribution filters plus strict client checks.**
  Project detail queries deployments, training jobs, and eval runs with
  `?projectId=` (supported by the OpenAPI list contracts) under
  project-scoped query keys, then keeps only rows whose published `projectId`
  equals the project. Training job rows publish no `projectId` on the wire;
  when the field is absent the server filter is the attribution, and when a
  runtime row carries it, it must match. Unattributed rows are never offered
  in the delivery picker.
- **The dataset step is honestly unverifiable.** The dataset list contract
  carries no project filter and the dataset schema no `projectId`, so the
  chain renders the data step as unknown with an explanatory note and a link
  that preselects the project on dataset creation, instead of guessing.
- **Service detail gains keys and project entry points.** Deployment detail
  already integrates term, price-on-renew, playground trial, call code,
  observability, and failure recovery; it now also links to API keys and,
  when `projectId` is present on the wire, back to the owning project. The
  deployments wizard preselects `projectId` from the URL like `modelId`.
- **Console ink moves to deep teal.** Light `--enterprise-*` values shift to
  the `#152e34` ink / `#526971` muted / `#d9e3e1` border family on `#f4f7f6`,
  and dark values to the matching teal-black scale; the indigo accent stays.
  Values change in place so the token-guard counts do not move.

## Consequences

- Role reachability is preserved by construction: every former route remains
  in `ROUTE_MANIFEST`, the command palette indexes all of them, and secondary
  groups render in both the sidebar and the mobile overflow sheet.
- Cross-project leakage is structurally excluded: chain counts, version
  history (training `outputVersionId`), and delivery items derive only from
  attributed rows; a mock or proxy that ignores `?projectId=` still fails the
  strict client check wherever the wire publishes the field.
- The dataset step cannot show a linked count until the backend publishes
  dataset attribution on reads; the UI says so rather than estimating.
- Navigation labels changed (`nav.*` and page titles) in both locales; tests
  assert keys, not copy, so future wording edits stay local.

## Sources

- `src/lib/nav.ts` and `src/lib/nav.test.ts` own the six-entry invariant.
- `src/pages/dashboard/nextStep.ts`, `src/pages/projects/projectChain.ts`, and
  `src/pages/project-detail-chain.test.tsx` own the derivation and its proof.
- Concept reference (read-only): the approved five-screen studio draft.
