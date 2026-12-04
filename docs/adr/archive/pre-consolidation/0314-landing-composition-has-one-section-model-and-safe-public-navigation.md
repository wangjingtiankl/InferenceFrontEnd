---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0314-landing-composition-has-one-section-model-and-safe-public-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 210ee0da5b86038cb01b9a5d63cecc2902cd48e706c38129a1d8b9d7e5a7281e
---

# Frontend ADR-0314: Landing composition has one section model and safe public navigation

## Context

Landing combines the public shell, announcement bar, locale-aware navigation, four decision sections, closing signature, and footer. It is reachable anonymously and shares session and announcement state with console surfaces.

## Decision

Shared link and footer styling has one owner. Announcements fall back silently to static copy, dismissal is keyed by announcement id, and layout reserves stable height. Public links normalize language prefixes, section numbers and footer anchors derive from LANDING_SECTIONS, POP return from calculator restores a recorded scroll offset while PUSH to root clears it, responsive navigation avoids mid-word wrapping, and duplicate or anonymous-dead console and registration exits are omitted.

## Consequences

Visitors must not see announcement errors, layout shift, wrong-language links, stale scroll jumps, duplicate primary actions, or protected-route dead ends. Reordering sections must update rail, headers, and footer anchors from the same source, and the closing signature remains outside the numbered decisions.

See [archived source comments](archive/source-comments/0314-landing-composition-has-one-section-model-and-safe-public-navigation.md).
