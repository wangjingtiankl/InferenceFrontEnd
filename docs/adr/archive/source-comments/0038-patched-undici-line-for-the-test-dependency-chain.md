---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0038-patched-undici-line-for-the-test-dependency-chain.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 37331816396bb089d1107c5a0d10961abe21ebb063bd3d9176a621a55e2023e9
---

# Frontend ADR-0038: Patched undici line for the test dependency chain

## Context

jsdom/Vitest transitively pins an undici line with known advisories.

## Decision

Override undici to the patched line despite being test-only so pnpm audit stays clean.

## Consequences

Keep the override until the upstream chain adopts a patch; removing it early reintroduces advisory failures.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `pnpm-workspace.yaml:3`, `pnpm-workspace.yaml:4`

```text
# jsdom (vitest chain) pins undici <8.10.2 — 11 patched advisories. Test-only
# dep, but pin the patched line anyway so `pnpm audit` stays a clean gate.
```
