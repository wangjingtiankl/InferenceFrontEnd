---
status: accepted
date: 2026-12-04
consolidates:
  - "0421"
  - "0422"
  - "0423"
  - "0424"
  - "0425"
  - "0426"
---

# Frontend ADR-0620: Landing controls, section shells, calculator entry, and sovereignty

## Context

This domain record consolidates ADR-0421 through ADR-0426. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0421 — Landing tier controls share one class and selection contract.** Define selected and unselected states in one shared class contract rather than copying component-specific class combinations.
- **ADR-0422 — Landing navigation links share one styling contract.** Use shared base, emphasis, and quiet link classes rather than divergent one-off color and hover rules.
- **ADR-0423 — Landing section shells own labels and blueprint decoration.** Keep section numbering and labels in the shared shell, and use blueprint decoration only as a low-contrast background layer.
- **ADR-0424 — Calculator entry preserves history, scroll, and funnel attribution as one action.** Use router state for calculator history, remember landing scroll because lazy remount can restore against a short skeleton document, and restore/report funnel state together on the client. Server logs cannot observe this navigation.
- **ADR-0425 — Landing sovereignty order supports bounded privacy claims.** Present operational control before privacy claims, avoid absolute security guarantees, and keep statements within the published data-boundary contract.
- **ADR-0426 — Sovereignty paired panels clarify the privacy boundary.** Use paired panels to separate platform controls from customer-controlled data handling, and describe privacy as a bounded responsibility split rather than a blanket promise.

## Consequences

- **ADR-0421:** Keyboard focus, active color, and spacing remain consistent across tier controls.
- **ADR-0422:** Navigation hierarchy remains consistent as sections evolve.
- **ADR-0423:** Labels cannot drift from the section index and decoration does not reduce text contrast.
- **ADR-0424:** Browser back behaves correctly, long landing pages reopen at the intended position, and acquisition analytics are not split across unrelated effects.
- **ADR-0425:** The section remains credible and does not promise legal or technical guarantees the service cannot verify.
- **ADR-0426:** Readers can tell which protections are provided and which remain customer obligations.

