---
status: accepted
date: 2026-12-04
consolidates:
  - "0319"
  - "0320"
  - "0321"
  - "0322"
  - "0323"
  - "0324"
---

# Frontend ADR-0603: Model deletion, notifications, observability, and member controls

## Context

This domain record consolidates ADR-0319 through ADR-0324. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0319 — Model deletion is final while adapter lineage follows the base.** Delete is hidden after deletion, uses typed tier-3 confirmation, invalidates the model list, detail, and versions, and returns the operator to the list because no deleted-model screen remains. Copy states that lists and pickers lose the row while live deployments continue through version rows. Adapter pickers offer only available detected parents, matching backend admission, and imported weights enter through ModelScope rather than a local upload affordance.
- **ADR-0320 — The model list keeps import as its only creation path.** The collapsible import panel is the only create path and opens through render-time state adjustment when the list is empty. Mobile layouts hide the identifier column because the detail page provides the full copyable id, preserving space for model meaning.
- **ADR-0321 — Console 404 stays inside the product context.** The not-found surface remains inside the console shell and offers both previous-page and dashboard exits.
- **ADR-0322 — Notification inbox pages belong to one org and filter walk.** A walk is identified by org plus status and carries that identity in state. A response arriving after the walk changes is dropped rather than rendered, appended, or allowed to advance the cursor. Opening a notice does not mutate it; action links only navigate, unread totals are org-wide rather than page statistics, and top-up links preserve their prefilled amount.
- **ADR-0323 — Observability keeps customer copy free of retired machine accounting.** Empty memo inputs are module constants, the Today preset anchors at mount rather than reading a clock during render, only settled amounts are shown, and the entire raw payload is withheld when it carries retired per-second card accounting. The Layout health probe is the single global probe.
- **ADR-0324 — Organization member controls fail closed behind a UI role gate.** Only owner or admin roles render mutation controls; other members receive a read-only table. Owners are locked against role change and removal, users cannot remove themselves, role changes confirm before mutating, and destructive removals use danger styling plus confirmation. Locked rows omit inoperative buttons and explain the lock through the badge title.

## Consequences

- **ADR-0319:** The console must not imply byte destruction, cascade deletion, or undo; a second delete must not be offered; validation polling must continue while data is undefined; and adapter lineage must come from wire lineage plus inherited detection rather than a client-invented fact. See [archived source comments](archive/source-comments/0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md).
- **ADR-0320:** No upload affordance may return, an empty state must not hide the primary action, and mobile density must not make identifiers consume half the viewport or lose access to the canonical id. See [archived source comments](archive/source-comments/0320-the-model-list-keeps-import-as-its-only-creation-path.md).
- **ADR-0321:** A navigation mistake must not throw an authenticated user out of the product context, and both recovery paths must remain available when history is unusable. See [archived source comments](archive/source-comments/0321-console-404-stays-inside-the-product-context.md).
- **ADR-0322:** Late pages must never mix organizations or filters, bulk and per-item writes must remain distinct, archived items lose write affordances, action links must not pay or mutate implicitly, and tests need a macrotask settle inside act for TanStack observer notifications. See [archived source comments](archive/source-comments/0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md).
- **ADR-0323:** Preset highlighting must not drift across midnight, memo identities must remain stable, machine units must not leak through either summary or raw views, and health must not be probed twice. See [archived source comments](archive/source-comments/0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md).
- **ADR-0324:** The UI gate is a necessary security and UX constraint rather than a temporary excuse, must fail closed while role data is unavailable, and should retain its semantics after backend enforcement lands. Backend errors continue to flow through the member error taxonomy. See [archived source comments](archive/source-comments/0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md).

## Sources

- [ADR-0319 — Model deletion is final while adapter lineage follows the base](archive/pre-consolidation/0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md)
- [ADR-0320 — The model list keeps import as its only creation path](archive/pre-consolidation/0320-the-model-list-keeps-import-as-its-only-creation-path.md)
- [ADR-0321 — Console 404 stays inside the product context](archive/pre-consolidation/0321-console-404-stays-inside-the-product-context.md)
- [ADR-0322 — Notification inbox pages belong to one org and filter walk](archive/pre-consolidation/0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md)
- [ADR-0323 — Observability keeps customer copy free of retired machine accounting](archive/pre-consolidation/0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md)
- [ADR-0324 — Organization member controls fail closed behind a UI role gate](archive/pre-consolidation/0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md)
