---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0201-reserved-menus-and-refusals-use-platform-owned-packets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 900cb228dd9de67e2e0bb7c5edb6bf03af3d3f426eec9f20516fabe6c1ce6cea
---

# Frontend ADR-0201: Reserved menus and refusals use platform-owned packets

## Context

Reserved options, alternatives, refusal packets, and speech-menu absence encode the supported declaration ladder.

## Decision

Offer only rungs from the same inverse used for quoting, return complete re-sendable alternatives, render empty-menu refusal packets without client composition, send no quote for an empty menu, and discriminate speech by absent contexts.

## Consequences

The console cannot invent a sellable rung, patch a declaration incorrectly, or compose advice that contradicts the platform.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/reservedEndpoints.test.ts:115`

```text
// The counterfactual is a COMPLETE re-sendable declaration, not a patch.
```

### `src/lib/resources/reservedEndpoints.ts:127`, `src/lib/resources/reservedEndpoints.ts:187`, `src/lib/resources/reservedEndpoints.ts:248`, `src/lib/resources/reservedEndpoints.ts:261`, `src/lib/resources/reservedEndpoints.ts:307`

```text
/** What a refused declaration could become instead. `params` is a COMPLETE
 *  re-sendable declaration — adopting one replaces the whole declaration and
 *  re-quotes; it is never a client-side transform of the current input.
 *  `lower_context` exists only on the token arm: a speech declaration has no
 *  context to lower. */
/**
 * A REFUSAL PACKET — the named reasons plus the counterfactuals that would
 * sell.
 *
 * The quote's refusal and the EMPTY MENU's refusal are the same packet
 * (ADR-0052 §#60): the platform renders both, so the console draws them the
 * same way and never composes a refusal of its own.
 */
/** One reachable speech rung (ADR-0084): an RTF multiple and the concurrency
 *  rungs the platform can back at it. No `contexts` — its ABSENCE is the
 *  wire's arm discriminant (plan Appendix A.1: field presence, not a flag). */
/**
 * GET /deployments/reserved/options — the MENU: what the platform can
 * actually back for one model version (ADR-0052 §#51).
 *
 * The menu is computed by the SAME inverse the quote runs, so a rung it
 * offers is a rung the quote can price — the console may offer it directly.
 * It carries no price and no machine: the menu says what can be backed, the
 * quote says what it costs. `sellable: false` is 暂不可售 — an empty menu, not
 * an error.
 *
 * An EMPTY menu carries the REFUSAL PACKET (ADR-0052 §#60): the named reasons
 * and the counterfactuals that would sell, rendered by the platform so the
 * console never has to invent one. There is nothing to quote at an empty
 * menu — the buyer never chose a rung — so the packet IS the answer.
 */
/** GET /deployments/reserved/options — the menu for one model version.
 *
 *  The read is org-scoped and the version must belong to the org (another
 *  org's version is a 404). The ladder is never stored server-side: the
 *  console refetches when the model version changes, and the platform
 *  recomputes it from the current evidence. */
```
