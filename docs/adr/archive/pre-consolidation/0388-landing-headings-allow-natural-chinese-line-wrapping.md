---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0388-landing-headings-allow-natural-chinese-line-wrapping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 206f7ae19283f21acb2aa1f74abc1f52ad9802a606a6bfeecaece1dae82d80e7
---

# Frontend ADR-0388: Landing headings allow natural Chinese line wrapping

## Context

chrome.tsx styles landing heading text containing CJK copy.

## Decision

Use wrapping rules suited to Chinese headings and avoid Latin-style forced unbreakable runs.

## Consequences

Long localized headings fit narrow viewports without clipping or horizontal overflow.

See [archived source comments](archive/source-comments/0388-landing-headings-allow-natural-chinese-line-wrapping.md).
