---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0354: Optional project attribution is omitted when absent

## Context

A deployment may be attributed to a client project, but attribution is optional.

## Decision

Represent no selection as an empty value and omit projectId from the purchase body.

## Consequences

Unattributed deployments do not send an empty or invented project identifier.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepDeployConfig.tsx:145`

```text
/* gh #199 — optional client-project attribution on the purchase */
```

### `src/pages/deployments/useDeployWizard.ts:46`, `src/pages/deployments/useDeployWizard.ts:47`

```text
// gh #199 — optional client-project attribution; '' = unattributed (field
// omitted from the purchase body).
```
