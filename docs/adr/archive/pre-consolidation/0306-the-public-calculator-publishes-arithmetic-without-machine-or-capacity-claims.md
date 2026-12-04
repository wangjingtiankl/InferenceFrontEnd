---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 77a87097f23e770577b58b15d8e6127f4126a00dbb451e31f74a5765e121396d
---

# Frontend ADR-0306: The public calculator publishes arithmetic without machine or capacity claims

## Context

The calculator is an anonymous comparison surface for a declared workload. Authenticated reserved quoting is unavailable to anonymous readers, so published prices come from the generated public rate card while session and funnel calls do not participate in arithmetic.

## Decision

Only generated, measured public prices are shown; an unmeasured workload receives quote-request copy rather than a guessed number or dead dash. The self-host side accepts only the reader total monthly cost, ratio and difference claims appear only when the published comparison supports them, displayed amounts use one integer-yuan rounding basis, and capacity decisions remain in the authenticated deployment wizard. Return navigation uses history only when a marked landing-page entry exists.

## Consequences

The public page must expose no machine form, internal rate, or capacity verdict. Screen arithmetic must remain reproducible from the six visible line items, missing self-host input means no total rather than zero, and rate-card changes require backend regeneration rather than local constants.

See [archived source comments](archive/source-comments/0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md).
