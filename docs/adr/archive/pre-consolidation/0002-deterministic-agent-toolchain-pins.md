---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0002-deterministic-agent-toolchain-pins.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f67fd0fbb6b01b7787ed80f43735fb014c35df721adfd0d8f4a88df2768b3306
---

# Frontend ADR-0002: Deterministic agent toolchain pins

## Context

The repo has no packageManager or engines declaration, while agent workers need a repeatable runtime.

## Decision

Pin Node 22 and pnpm 11 in .agent/mise.toml for agent workers.

## Consequences

Changing the pin is an explicit toolchain decision and must be checked against Docker and pnpm policy.

See [archived source comments](archive/source-comments/0002-deterministic-agent-toolchain-pins.md).
