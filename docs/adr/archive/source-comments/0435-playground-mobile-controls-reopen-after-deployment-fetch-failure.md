---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0435-playground-mobile-controls-reopen-after-deployment-fetch-failure.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 624df9f4cd071b1967f53c34941bdfb39566548e29c56c68c7a5a436968da1d5
---

# Frontend ADR-0435: Playground mobile controls reopen after deployment-fetch failure

## Context

ConfigCard hides detailed controls in a mobile disclosure and fetches available deployments.

## Decision

Auto-open mobile controls once per deployment-fetch failure so Retry is reachable. Use React’s render-time reset idiom to open in the same commit while preserving the user’s ability to close the panel.

## Consequences

A failed deployment fetch cannot strand mobile users behind hidden controls, and reopening does not create a permanent forced-open state.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/ConfigCard.tsx:105`, `src/pages/playground/ConfigCard.tsx:106`, `src/pages/playground/ConfigCard.tsx:109`, `src/pages/playground/ConfigCard.tsx:110`, `src/pages/playground/ConfigCard.tsx:111`, `src/pages/playground/ConfigCard.tsx:112`, `src/pages/playground/ConfigCard.tsx:113`

```text
// mobile-only disclosure — fields collapse by default under md so the answer
// terminal stays in the first viewport; md+ always shows the full form.
// a failed deployments fetch must be visible on mobile — auto-open the
// collapsed controls once instead of hiding the only Retry behind them.
// Adjusting the state during render (React's "reset when a source changes"
// idiom) opens it in the same commit, once per failure — the user can
// still close it while the error is on screen.
```
