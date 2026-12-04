---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0507-evaluation-tenant-views-expose-scores-and-charges-while-hiding-machine-and-cost-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 11b63b718f028e8d5d1480b1170b3b3b0b9209e183fa46a3b157cb44cae66b6b
---

# Frontend ADR-0507: Evaluation tenant views expose scores and charges while hiding machine and cost basis

## Context

Runs share a capped example set and expose tenant summaries, not runner records.

## Decision

The cap mirrors eval.maxExamples. Legs/reports expose scores, counts and charged money but no card, card-seconds, formation, rate or source cost. Report is returned on GET; production stores reportUri. The mock sells no tiers, so every run is leg-billed and has one fee slot.

## Consequences

The UI renders score/charge facts without machine economics or treating rows as report stores.

See [archived source comments](archive/source-comments/0507-evaluation-tenant-views-expose-scores-and-charges-while-hiding-machine-and-cost-basis.md).
