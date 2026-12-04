---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0002-deterministic-agent-toolchain-pins.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6bbd83fdc975738f3f5da4da20e36798df384cf3db8f358d773af2729af474c3
---

# Frontend ADR-0002: Deterministic agent toolchain pins

## Context

The repo has no packageManager or engines declaration, while agent workers need a repeatable runtime.

## Decision

Pin Node 22 and pnpm 11 in .agent/mise.toml for agent workers.

## Consequences

Changing the pin is an explicit toolchain decision and must be checked against Docker and pnpm policy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.agent/mise.toml:1`

```text
# Toolchain pins for agent workers (repo itself declares no version).
```
