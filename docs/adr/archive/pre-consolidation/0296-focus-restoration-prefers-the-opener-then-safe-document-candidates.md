---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0296-focus-restoration-prefers-the-opener-then-safe-document-candidates.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7f9b3a98d8f1de5d35571e1175204cdbf9a6771c2de55705c9a03a09840987e0
---

# Frontend ADR-0296: Focus restoration prefers the opener, then safe document candidates

## Context

Restoring focus to a removed trigger would fail and blind keyboard users.

## Decision

Check trigger isConnected, then a viable current-active element, then header/footer safe defaults; let browser body fallback stand when none exists.

## Consequences

Focus returns predictably without scrolling or landing on a detached node.

See [archived source comments](archive/source-comments/0296-focus-restoration-prefers-the-opener-then-safe-document-candidates.md).
