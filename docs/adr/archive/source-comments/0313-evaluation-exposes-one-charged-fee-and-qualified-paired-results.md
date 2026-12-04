---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0313-evaluation-exposes-one-charged-fee-and-qualified-paired-results.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8f07f26aebc03467c71d32617c64c752579a9f608e1edc2d6c02d0ebbf917a9e
---

# Frontend ADR-0313: Evaluation exposes one charged fee and qualified paired results

## Context

Evaluation list and detail surfaces report customer-facing scores, charged amounts, settled legs, and exports. Single and paired runs have different payload and billing shapes, and failed runs may already have incurred leg charges.

## Decision

chargedCny is the one fee slot; measured cost, rates, cards, and card-seconds are not tenant claims. Partial failure remains visible when money left the wallet, settled-leg breakdowns appear only where the billing model supports them, and an empty settled list on failure is meaningful. Single runs omit base-dependent columns and winners, paired winners use wire averages and paired-test qualification, interval bounds fail safely, and markdown export uses the backend attachment.

## Consequences

The UI must not infer a price before settlement, hide charges after failure, fabricate a second leg, or turn platform measurement records into tenant-facing machine facts. Comparisons and exports must use identical verdict phrasing and the same wire statistics.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Eval.tsx:117`, `src/pages/Eval.tsx:118`, `src/pages/Eval.tsx:119`, `src/pages/Eval.tsx:120`, `src/pages/Eval.tsx:126`, `src/pages/Eval.tsx:134`, `src/pages/Eval.tsx:141`

```text
// The ONE fee slot (#61) is `r.chargedCny` — what the run was
// charged, wherever it came from: a completed run's settled price
// or a failure's accrued leg debits. Never the measured cost,
// never a rate. Null while the run is queued or running.
/* a run that failed after its legs had already drawn was partly
                        charged — the money left the wallet, so the row says so (#62) */
/* winner derived the same way the backend comparison does — same wire avgScore values */
/* a 'single' run has no base leg, so there is no winner to derive —
                         the row carries the pass rate */
```

### `src/pages/EvalDetail.tsx:45`, `src/pages/EvalDetail.tsx:46`, `src/pages/EvalDetail.tsx:47`, `src/pages/EvalDetail.tsx:79`, `src/pages/EvalDetail.tsx:80`, `src/pages/EvalDetail.tsx:99`, `src/pages/EvalDetail.tsx:100`, `src/pages/EvalDetail.tsx:146`, `src/pages/EvalDetail.tsx:147`, `src/pages/EvalDetail.tsx:148`, `src/pages/EvalDetail.tsx:151`, `src/pages/EvalDetail.tsx:179`, `src/pages/EvalDetail.tsx:180`, `src/pages/EvalDetail.tsx:192`, `src/pages/EvalDetail.tsx:193`, `src/pages/EvalDetail.tsx:207`, `src/pages/EvalDetail.tsx:208`, `src/pages/EvalDetail.tsx:214`, `src/pages/EvalDetail.tsx:215`, `src/pages/EvalDetail.tsx:233`, `src/pages/EvalDetail.tsx:269`, `src/pages/EvalDetail.tsx:285`, `src/pages/EvalDetail.tsx:294`, `src/pages/EvalDetail.tsx:327`, `src/pages/EvalDetail.tsx:360`, `src/pages/EvalDetail.tsx:382`, `src/pages/EvalDetail.tsx:417`, `src/pages/EvalDetail.tsx:449`

```text
// Wilson/conditional intervals arrive as number[] — minItems/maxItems 2 is prose,
// not a tuple type, so both ends are read through this and a missing bound prints
// as '—' rather than 'undefined%'.
// ADR-0050: the modes are different products — a 'single' re-run must omit
// baseVersionId, a 'paired' one must carry it (the backend 400s otherwise).
// Report export (issue 14 item 4): the backend ships a text/markdown
// attachment; download it as a .md file named after the run.
// The legs that were charged, and what each cost (#62). NULL when the run's
// price was not leg-level (a run that bought a resolution tier is charged
// once, for the run) — then this table does not appear at all.
// Narrowed once: a 'single' report carries neither of these (ADR-0050 decision 1).
// The ONE fee slot (#61): what was actually charged. A run that has not
// been charged yet says so rather than quoting a price.
// A 'single' run scored one version — a base column would be a column of dashes,
// so it is dropped rather than filled.
// The breakdown of the fee slot: which legs were charged, and what each cost
// (#62). The money left the wallet, so the receipt names them.
// Layout widens to 1650 at 2xl while BlueprintShell caps at 1280 — stretch the
// shell at 2xl so the content column doesn't leave a dead band on the right.
/* a run that failed after its legs had already drawn was partly
              charged — the money left the wallet, so the detail says so (#62) */
/* verdict headline (issue 14 item 4): "candidate vs base, N examples,
                avg X → Y, winner" is the headline; the money is a line in the meta
                table above. Same phrasing as the markdown export. */
/* atomic chunks: wrap can only land between spans, so the
                        "vs X (+Δ)" comparison never splits mid-phrase */
/* ADR-0050 decision 8: a winner is qualified by the paired test —
                        reports carry the sentence stating what the sample resolves. */
/* the legs that were charged — the breakdown of the fee slot (#62).
                A failed run shows it even when it is empty: "no leg was settled"
                is the fact that tells the customer the failure cost nothing. */
/* a 'single' run never has a second leg — promising one here
                          would be a placeholder that never fills */
/* the "completed legs keep their charge" claim is only true once a leg
                        settled — otherwise it contradicts the settled-legs section below it */
/* the leg's own charge — a run that bought a resolution
                                    tier is charged once for the run, so its legs carry
                                    no fee of their own (#61). The card and the
                                    card-seconds are the platform's record (#58). */
/* the rate's honest form is the rate with its spread, and the
                                statement of it is generated once server-side */
```
