---
status: accepted
date: 2026-12-29
---

# Frontend ADR-0644: Final integration tree merges public and learning redesigns

## Context

Three workers redesigned disjoint surfaces from the same base: studio
(0642/0643), public landing, and training/eval. The public branch added
landing copy containing the words the measured-claim guard reserves for
whitelisted true statements, and the learning branch added tests using
`JSON.stringify` fixtures that breach the token baseline. Integration also
had to settle disputed facts: whether `TrainingJob` rows publish
`projectId`, and whether a training quote may be presented as charged.

## Decision

- **This tree is the integration result.** Public (`3d54120`) and learning
  (`0bf9eee`) merge in as ancestors; no history is rewritten and neither
  side's changes are dropped. Resource modules keep both contracts:
  studio's `?projectId=` list params and keys alongside learning's quote
  types and endpoints.
- **`TrainingJob` rows publish no `projectId` (verified in OpenAPI).** The
  list endpoint accepts `?projectId=` under the viewer grant gate, so
  attribution is the server filter for rows that omit the field; when a
  runtime row carries `projectId` it must match strictly. The mock
  publishes the field; the real wire does not. Version history therefore
  relies on exact version-id bindings plus the filtered lists, never on a
  row field the contract lacks.
- **Quotes are quotes.** Training fees in version history show the locked
  `quote.priceCents` labeled as a quote; `chargedOn: reserved_window`
  quotes carry an explicit not-charged-per-job note. Only eval
  `chargedCny` is presented as charged.
- **Guard breaches fix at the source.** Landing copy that said "非实测"
  in negation is reworded to "非真实评测" so the measured-claim whitelist
  stays limited to evidenced statements. Test fixtures use literal JSON
  strings instead of raising the `jsonStringify` token baseline.
- **Layout follow-ups from screenshots:** project progress, next step, and
  version history precede project metadata; eval conclusions precede
  paired statistics and answers, with the parameter table after the
  examples, single-model mode retained; billing summary no longer repeats
  wallet balances and localizes balance/order states; the service access
  panel does not repeat the header state badge; sidebar groups containing
  the active route expand on navigation.

## Consequences

The merged tree typechecks and builds with all three test sets green.
Dataset attribution still has no wire field (reference-based usage only,
0643). Secondary-nav expansion is navigation-triggered; a group the user
collapses while inside it stays collapsed until the next navigation.
