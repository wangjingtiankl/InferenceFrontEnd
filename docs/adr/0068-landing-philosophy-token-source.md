---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0068: Landing philosophy token source

## Context

Landing enterprise colors need a stable source rather than scattered literals.

## Decision

Keep the Enterprise Black palette as a single-source mirror in the root token layer.

## Consequences

Landing color changes flow from tokens; direct literals bypass theme and tooling contracts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:55`

```text
/* Enterprise Black — Landing philosophy single source (hardcode mirror) */
```
