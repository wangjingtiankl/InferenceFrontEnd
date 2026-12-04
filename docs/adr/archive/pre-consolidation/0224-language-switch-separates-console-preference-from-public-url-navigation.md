---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0224-language-switch-separates-console-preference-from-public-url-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b75c314e9373525793a755259e35a5fd129696bb9ed555c47dea70be371ef21b
---

# Frontend ADR-0224: Language switch separates console preference from public URL navigation

## Context

Console language is stored preference, while public language is part of the URL and SEO contract.

## Decision

Synchronize i18n and the locale store both ways. On public pages navigate to the localized /en path and persist preference; in console only set the store.

## Consequences

The toggle never disagrees with content, and public hreflang/OG language remains truthful.

See [archived source comments](archive/source-comments/0224-language-switch-separates-console-preference-from-public-url-navigation.md).
