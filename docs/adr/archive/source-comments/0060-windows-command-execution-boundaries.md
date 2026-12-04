---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0060-windows-command-execution-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d7e8fdd19d9d9e363610fdd19a2cbd8d9735cc50ac3d1216328c2d55c7a55450
---

# Frontend ADR-0060: Windows command execution boundaries

## Context

pnpm is a .cmd on Windows while ssh/scp/curl are executables whose remote quoting must remain untouched.

## Decision

Use shell only for Windows pnpm and never for ssh, scp or curl.

## Consequences

This avoids ENOENT/.cmd failures without corrupting remote quotes; launching changes must preserve the split.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:88`, `scripts/release-console.mjs:89`

```text
// Windows 上 `pnpm` 是 .cmd —— 不带 shell 直接 spawn 会 ENOENT（Node 的 .cmd 保护）。
// ssh / scp / curl 是真的 .exe，永远不带 shell（远端命令里的引号必须原样过去）。
```
