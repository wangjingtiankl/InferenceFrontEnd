---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0231-mock-strip-tests-account-for-react-19-and-announce-status-accessibly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ae8271d1588f2c33917e293998b4ab2bd18e62088fdc396f1a3e1099b762efc9
---

# Frontend ADR-0231: Mock strip tests account for React 19 and announce status accessibly

## Context

The jsdom suite has no global React setup and the strip is a transient developer status.

## Decision

Opt into React 19 act explicitly and expose a status region while marking the decorative dot aria-hidden.

## Consequences

Tests reflect the real React environment and assistive technology hears the mode change without redundant decoration.

See [archived source comments](archive/source-comments/0231-mock-strip-tests-account-for-react-19-and-announce-status-accessibly.md).
