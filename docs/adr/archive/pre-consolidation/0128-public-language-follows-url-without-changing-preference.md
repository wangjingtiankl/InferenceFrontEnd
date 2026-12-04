---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0128-public-language-follows-url-without-changing-preference.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9f2b206d23014932c9642f44d1b64222dea1586a2541248a02d4a0657fa25a21
---

# Frontend ADR-0128: Public language follows URL without changing preference

## Context

LocaleGate, i18n bootstrap, and the locale store apply language for public URLs and console preference.

## Decision

Derive public language from /en/* for document metadata, otherwise use the stored or navigator preference; rendering synchronization must not persist a preference.

## Consequences

hreflang and Open Graph language stay correct while merely visiting an English deep link leaves the user preference unchanged.

See [archived source comments](archive/source-comments/0128-public-language-follows-url-without-changing-preference.md).
