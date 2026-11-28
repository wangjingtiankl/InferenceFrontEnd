---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0246: Terminal cards expose an explicit dark-surface variant

## Context

Most cards use the Enterprise Black default, while code and stream blocks sometimes need a darker terminal field.

## Decision

Keep TerminalCard defaults unchanged and require the explicit terminal surface variant for dark fallback content.

## Consequences

Existing cards do not drift and callers make the darker choice deliberately.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/blueprint/TerminalCard.tsx:91`

```text
/**
 * Terminal surface variant — dark terminal chrome (bg-enterprise-terminal) for code/stream blocks.
 * Uses bg-enterprise-terminal for header/body when a dark terminal is needed, preserving
 * Enterprise Black TerminalCard default. Provide explicit choice for tickets needing dark fallback.
 */
```
