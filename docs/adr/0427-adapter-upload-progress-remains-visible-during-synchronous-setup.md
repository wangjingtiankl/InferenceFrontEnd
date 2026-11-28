---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0427: Adapter upload progress remains visible during synchronous setup

## Context

AdapterUploadCard transitions from local file validation into adapter creation.

## Decision

Yield or expose progress before synchronous ZIP/metadata setup so the interface does not appear frozen.

## Consequences

Users receive feedback while local adapter processing runs and can distinguish processing from network failure.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/AdapterUploadCard.tsx:55`

```text
// Upload progress / validation status stays visible even when the form is collapsed.
```
