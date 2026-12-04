---
status: accepted
date: 2026-12-04
consolidates:
  - "0547"
  - "0548"
  - "0549"
---

# Frontend ADR-0641: Training estimate refusal, agent context, and documentation governance

## Context

This domain record consolidates ADR-0547 through ADR-0549. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0547 — A refused training estimate carries no price.** `src/pages/billing/useCostEstimate.ts` owns the preview as a snapshot, `EstimateResult = { estimate, config }`. The four declared numbers are captured before the request and the card — caption, confidence line and raw JSON — renders only from that snapshot, so an edit cannot relabel a completed price. Any rejection clears the result, leaving the banner and its retry as the only thing on screen. The banner composes two owners: `explainError` with the training scope for the platform's verdict, and `explainFieldIssues` (`src/lib/error-taxonomy.ts`) for the field detail. `explainFieldIssues` maps only the wire's own issue shape — `too_small` / `too_big` with `minimum` / `maximum` / `inclusive` onto `common.validation.*` — and falls back to the backend's verbatim issue text for anything else, so an unmapped code still reaches the screen unchanged. The console states no bound of its own. The 16B scope and the positive-row bound are the platform's numbers, and no client-side pre-validation is added to "improve" the exchange; `mock/handlers/mlops/billing.ts` mirrors both refusal shapes instead, because a branch the mock cannot answer is a branch no test can pin.
- **ADR-0548 — Canonical agent context is budgeted in CI.** `AGENTS.md` is the only canonical global-always instruction file. It contains fast-feedback commands, a minimal architecture map, and irreducible product or operational traps. Scoped detail stays in `docs/agents/`; decision history stays in `docs/adr/`; harness files keep only pointers or mechanics unique to that harness. `scripts/check-agent-context.mjs` enforces an 80-line / 4096-byte cap on `AGENTS.md` and requires the worker brief and comment-cleanup skill to point back to it. The guard is part of `pnpm verify` and runs in `.github/workflows/agent-context.yml`. The full backend-dependent gate remains on `.githooks/pre-push`. Repo-native tests own recurring implementation traps: storage-key literals stay in the registry, query-key arrays come from resource factories, state labels resolve in both locales, and release automation preserves Windows execution, asset cleanup, dry-run defaults, and no-dependency cutover.
- **ADR-0549 — Documentation is governed by scope, freshness, and budget guards.** Code, types, and tests own implementation facts. Current documentation owns non-derivable intent, constraints, contract semantics, and runbooks. ADRs own decision history. Point-in-time material belongs under `docs/archive/` or `docs/adr/archive/`. `scripts/check-docs.mjs` recursively checks active documentation, validates frontmatter, compares declared `watch-paths` with git changes, enforces per-type budgets, checks scoped-guide and ADR indexes, and validates ADR status and replacement links. The ADR index is generated from filenames, titles, and status by `scripts/generate-adr-index.mjs`; the checker validates that generated artifact instead of a hand-maintained table. ADR source-comment appendices are not valid active ADR content. For an uncommitted change set, a document whose watched paths changed in the same working tree may set `verified-worktree: true` while `verified-against` names current HEAD. This is an explicit local re-verification attestation; it stops applying as soon as HEAD moves. The guard runs in report mode until the existing corpus is triaged. Strict mode is enabled only after code mirrors, duplicate ADRs, source appendices, and point-in-time active documents have been removed or archived. `scripts/archive-adr-source-comments.mjs` performs the source-appendix migration deterministically, preserving each original body and a SHA-256 manifest under `docs/adr/archive/source-comments/`.

## Consequences

- **ADR-0547:** - A refused configuration cannot be read as a quote on the money page. - The priced configuration stays truthful across edits, including a mid-flight language switch. - Field-level validation copy now has one owner shared with the rest of the error taxonomy; new zod issue codes need an entry there, not a call-site ternary. - The live-state-label pattern itself is not mechanically guarded. This surface was fixed because it quotes money; `src/components/ServerlessEstimatePanel.tsx` renders a preview the same way and would need the same treatment if it ever carries a number plus a label.
- **ADR-0548:** New global prose must retire old prose or move to an on-demand scoped document. Harness-specific setup does not become a second source of repository truth. CI catches context bloat without requiring backend credentials or a sibling checkout; humans and harnesses receive the same deterministic failure messages.
- **ADR-0549:** - Code changes can fail documentation verification even when the document body was not edited. - Missing owners, triggers, indexes, and replacements are visible in CI. - Documentation growth must retire old prose, archive history, or move code-derived facts into generators and tests. - Historical material remains recoverable without being treated as current truth.

## Sources

- [ADR-0547 — A refused training estimate carries no price](archive/pre-consolidation/0547-refused-training-estimate-carries-no-price.md)
- [ADR-0548 — Canonical agent context is budgeted in CI](archive/pre-consolidation/0548-canonical-agent-context-is-budgeted-in-ci.md)
- [ADR-0549 — Documentation is governed by scope, freshness, and budget guards](archive/pre-consolidation/0549-documentation-is-governed-by-scope-freshness-and-budget-guards.md)
