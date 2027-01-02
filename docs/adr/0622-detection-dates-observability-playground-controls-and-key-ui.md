---
status: accepted
date: 2026-12-04
consolidates:
  - "0433"
  - "0434"
  - "0435"
  - "0436"
  - "0437"
  - "0438"
---

# Frontend ADR-0622: Detection dates, observability, Playground controls, and key UI

## Context

This domain record consolidates ADR-0433 through ADR-0438. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0433 — Detection timestamps render as local calendar days.** Treat detectedAt as the fact timestamp and format the local calendar day; do not slice an ISO string into a UTC date.
- **ADR-0434 — Observability inspection exposes purchase facts, not hidden machine details.** Expose the reserved purchase promise and observable runtime facts without adding hidden machine inventory.
- **ADR-0435 — Playground mobile controls reopen after deployment-fetch failure.** Auto-open mobile controls once per deployment-fetch failure so Retry is reachable. Use React’s render-time reset idiom to open in the same commit while preserving the user’s ability to close the panel.
- **ADR-0436 — Playground run gating prevents known-invalid requests.** Disable Run until required configuration is valid and no known deployment or form blocker exists.
- **ADR-0437 — Playground advanced preferences use best-effort browser storage.** Treat localStorage writes as best-effort: catch storage failures and continue with in-memory defaults because privacy modes or quota limits can make persistence unavailable.
- **ADR-0438 — Playground keys UI shares one organization-scoped component.** Reuse the shared key-management component so organization selection and key mutations have one owner.

## Consequences

- **ADR-0433:** Users in non-UTC timezones see the correct local day and tests verify calendar semantics.
- **ADR-0434:** Diagnosis remains useful while public and reserved surfaces stay within their disclosure contract.
- **ADR-0435:** A failed deployment fetch cannot strand mobile users behind hidden controls, and reopening does not create a permanent forced-open state.
- **ADR-0436:** The client avoids requests that can only fail and reserves server errors for genuine runtime conditions.
- **ADR-0437:** A blocked storage API does not break the form or Playground; the preference simply is not retained.
- **ADR-0438:** Playground and API-key pages cannot drift in masking, revocation, or tenant scoping.

