---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0085-print-and-screenshot-visibility-without-intersectionobserver.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 19b855a6d30d5563308c8cc9315eff816e250ce34a6140596988ce9b2b726277
---

# Frontend ADR-0085: Print and screenshot visibility without IntersectionObserver

## Context

Screenshots and printing do not run the entrance observer, so hidden-default content disappears.

## Decision

Keep content visible by default and treat entrance animation as progressive enhancement.

## Consequences

Observer or JS failures cannot remove substantive content.

See [archived source comments](archive/source-comments/0085-print-and-screenshot-visibility-without-intersectionobserver.md).
