---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9b8dd8cb9b255fd1c757f151a47789ff488762caee87c8965ef3c440d2c9ef50
---

# Frontend ADR-0328: Public legal pages keep localized facts and shared footer identity

## Context

Privacy and terms are public localized pages whose substantive copy lives in locale resources. Their Chinese source provenance and English translation must describe the same legal facts, while filing links repeat landing footer identity.

## Decision

The page renders locale content only, with /en/privacy and /en/terms as real public routes, and reuses landing footer filing links and ICP identity instead of maintaining a second set.

## Consequences

English readers must not receive hardcoded Chinese terms, clause counts, dates, amounts, entities, and filing numbers must stay aligned across translations, and footer identity changes must be made in one shared source.

See [archived source comments](archive/source-comments/0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md).
