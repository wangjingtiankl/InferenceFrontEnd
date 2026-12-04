---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0315-landing-navigation-and-content-structure-are-machine-guarded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b0697e82fdfa88bf237cc1db81cadf14212a48c20ec39bb391e686de01c55598
---

# Frontend ADR-0315: Landing navigation and content structure are machine-guarded

## Context

Public-page regressions in locale links, section numbering, announcement fallback, retired demo vocabulary, and documented locale keys previously passed builds because they were semantic copy or navigation defects rather than type errors.

## Decision

The top navigation is the sole public docs exit and uses PublicLink; desktop and mobile share NAV_LINKS. Section numbers are derived and contiguous, closing is excluded, announcement CTA targets stay on the public allowlist, retired demo and trial terms are banned even in negations, and documented public locale keys are contracts with ordered-path lookup plus an explicitly asserted retired-key list.

## Consequences

Tests must supply array-returning translation stubs and a minimal matchMedia polyfill, must not treat code-sample paths as rendered spec copy, and must fail when a documented key disappears, a retired key returns, a section writes its own literal number, or a public link loses its locale prefix.

See [archived source comments](archive/source-comments/0315-landing-navigation-and-content-structure-are-machine-guarded.md).
