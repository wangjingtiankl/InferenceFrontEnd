---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0021-short-focus-capture-timeout-avoids-render-stalls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8d9aae1e1585974badd311bfa705187bc291a079eeed6b240ff8a0d54e7e26a5
---

# Frontend ADR-0021: Short focus-capture timeout avoids render stalls

## Context

Frequent live re-renders and Playwright stability waits previously stalled a step for 30 seconds.

## Decision

Use a short focus locator timeout and allow smooth scroll/layout to settle before measuring.

## Consequences

Focus capture must not hang the timeline; timeout and settle delay changes need joint review.

See [archived source comments](archive/source-comments/0021-short-focus-capture-timeout-avoids-render-stalls.md).
