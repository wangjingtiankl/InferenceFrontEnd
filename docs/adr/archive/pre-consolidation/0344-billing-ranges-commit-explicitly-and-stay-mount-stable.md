---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 163bcdcd82291d62c8643d518dc4db7731d7e5156c4cd61596530f40b4cc2b57
---

# Frontend ADR-0344: Billing ranges commit explicitly and stay mount-stable

## Context

Usage queries must not rerun on every draft keystroke, and a default date window must not drift during a mounted session.

## Decision

Key queries from an explicitly committed range and capture the default window once at mount.

## Consequences

Draft edits remain local until fetch/preset, and query keys and default Date objects stay stable.

See [archived source comments](archive/source-comments/0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md).
