---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0387-landing-header-clock-is-localized-for-the-active-locale.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f28a110e7630582eb4733ef964aa48057b7f706b33f7eddb8671516788177101
---

# Frontend ADR-0387: Landing header clock is localized for the active locale

## Context

chrome.tsx displays a small current-time indicator.

## Decision

Format the clock using the active locale and update it through a bounded interval rather than embedding a fixed regional time.

## Consequences

The indicator remains meaningful for international visitors and does not imply a deployment region.

See [archived source comments](archive/source-comments/0387-landing-header-clock-is-localized-for-the-active-locale.md).
