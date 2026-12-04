---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0183-resource-modules-own-named-wire-wrappers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ae885fed991ac26af3f2e78ff596a5c42733d15fd51d8b359d2d95c8586857c2
---

# Frontend ADR-0183: Resource modules own named wire wrappers

## Context

Named wrapper declarations across the assigned resource modules.

## Decision

Declare every endpoint-specific post-envelope wrapper in its resource module and assert it through src/types/wire-contract.ts instead of embedding unchecked shapes at call sites.

## Consequences

A wrapper-key rename fails at a route-naming contract line and additive siblings remain visible to the explicit dig.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/announcements.ts:25`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/artifacts.ts:53`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/billing.ts:30`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/contracts.ts:32`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/datasets.ts:10`

```text
/**
 * The wire WRAPPER of the create answer — declared here (not inline at the call
 * site) so the wire contract can be checked against the backend's openapi.yaml:
 * a renamed wrapper key breaks the build instead of reaching the screen as an
 * undefined read. See src/types/wire-contract.ts.
 */
```

### `src/lib/resources/deployments.ts:11`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key
 * (deployment → endpoint) breaks the build instead of reaching the screen as
 * an undefined read. See src/types/wire-contract.ts.
 */
```

### `src/lib/resources/evals.ts:18`

```text
/**
 * The wire WRAPPER of the create answer — declared here (not inline at the call
 * site) so the wire contract can be checked against the backend's openapi.yaml:
 * a renamed wrapper key breaks the build instead of reaching the screen as an
 * undefined read. See src/types/wire-contract.ts.
 */
```

### `src/lib/resources/invoices.ts:23`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/models.ts:11`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * They are declared here (not inline at the call site) so the wire contract
 * can be checked against the backend's openapi.yaml: a renamed wrapper key
 * (versions → items) breaks the build instead of reaching the screen as an
 * undefined read. See src/types/wire-contract.ts.
 */
```

### `src/lib/resources/notifications.ts:34`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 *
 * read-all and archive answer a COUNT (the spec's `read` / `archived`), not a
 * flag — the count is how many rows this call touched.
 */
```

### `src/lib/resources/observability.ts:23`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/projects.ts:23`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```

### `src/lib/resources/training.ts:45`

```text
/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
```
