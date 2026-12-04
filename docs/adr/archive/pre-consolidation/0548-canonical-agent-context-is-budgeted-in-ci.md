---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0548-canonical-agent-context-is-budgeted-in-ci.md
source-status: accepted
source-date: 2026-12-04
source-body-sha256: 3d38e098f02d9eb2b89f4d28122baeb2375c2cf7e8ae52009e7945949d340420
---

# Frontend ADR-0548: Canonical agent context is budgeted in CI

## Context

Agent-facing guidance was split between a global root guide, a worker brief, a lazy comment-cleanup skill, and ignored harness artifacts. The root guide repeated rules already enforced by TypeScript, oxlint, and Vitest, while harness-specific files repeated commands and architecture. This made every task pay for stale or derivable prose and allowed future entrypoints to fragment the same guidance.

The full verification gate cannot run in a backend-less CI checkout because OpenAPI, public-rate-card, and GPU-band drift checks require the sibling `InferenceAndTrain` repository.

## Decision

`AGENTS.md` is the only canonical global-always instruction file. It contains fast-feedback commands, a minimal architecture map, and irreducible product or operational traps. Scoped detail stays in `docs/agents/`; decision history stays in `docs/adr/`; harness files keep only pointers or mechanics unique to that harness.

`scripts/check-agent-context.mjs` enforces an 80-line / 4096-byte cap on `AGENTS.md` and requires the worker brief and comment-cleanup skill to point back to it. The guard is part of `pnpm verify` and runs in `.github/workflows/agent-context.yml`. The full backend-dependent gate remains on `.githooks/pre-push`.

Repo-native tests own recurring implementation traps: storage-key literals stay in the registry, query-key arrays come from resource factories, state labels resolve in both locales, and release automation preserves Windows execution, asset cleanup, dry-run defaults, and no-dependency cutover.

## Consequences

New global prose must retire old prose or move to an on-demand scoped document. Harness-specific setup does not become a second source of repository truth. CI catches context bloat without requiring backend credentials or a sibling checkout; humans and harnesses receive the same deterministic failure messages.
