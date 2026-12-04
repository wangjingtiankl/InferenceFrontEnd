---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0011-zcode-ignore-synchronization-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2f72bc004e1ded29ea9992973486bc19a162db292e4400f48d955746880747cf
---

# Frontend ADR-0011: ZCode ignore synchronization boundary

## Context

ZCode rewrites its managed exclusion region, but custom exclusions must survive sync and restoration.

## Decision

Treat the region above the marker as synchronized and keep custom rules only below the custom-rules marker.

## Consequences

Custom rules placed in the managed region can be lost; marker removal must preserve the boundary.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.zcodeignore:16`, `.zcodeignore:44`

```text
# ===== ↑ 以上同步自 .gitignore（「从 .gitignore 同步」只重写以上部分）=====
# ----- ↑ 以上为 ZCode 默认排除规则（自定义规则请写在本行下方，不会被同步/恢复改动）-----
```
