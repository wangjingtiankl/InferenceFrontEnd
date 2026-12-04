---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0038-patched-undici-line-for-the-test-dependency-chain.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5dd15e89ecec8a33ffb94752a4fbdab96f94a189a570dc23b33de42668c4d6d5
---

# Frontend ADR-0038: Patched undici line for the test dependency chain

## Context

jsdom/Vitest transitively pins an undici line with known advisories.

## Decision

Override undici to the patched line despite being test-only so pnpm audit stays clean.

## Consequences

Keep the override until the upstream chain adopts a patch; removing it early reintroduces advisory failures.

See [archived source comments](archive/source-comments/0038-patched-undici-line-for-the-test-dependency-chain.md).
