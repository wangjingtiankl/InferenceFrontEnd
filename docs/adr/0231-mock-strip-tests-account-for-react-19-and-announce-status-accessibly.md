---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0231: Mock strip tests account for React 19 and announce status accessibly

## Context

The jsdom suite has no global React setup and the strip is a transient developer status.

## Decision

Opt into React 19 act explicitly and expose a status region while marking the decorative dot aria-hidden.

## Consequences

Tests reflect the real React environment and assistive technology hears the mode change without redundant decoration.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/MockModeStrip.test.tsx:26`, `src/components/MockModeStrip.test.tsx:54`

```text
// React 19 act() needs this opt-in in jsdom (vite.config has no setupFiles).
// A status region, so a screen reader hears it — and the dot is decorative.
```
