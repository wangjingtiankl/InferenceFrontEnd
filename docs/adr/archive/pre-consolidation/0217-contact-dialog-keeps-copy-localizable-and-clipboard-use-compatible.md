---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0217-contact-dialog-keeps-copy-localizable-and-clipboard-use-compatible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e0ccbd15d8fbc1d3a763a7ebbe768ca2f38a747b1b6d920c0cfc952787ea0508
---

# Frontend ADR-0217: Contact dialog keeps copy localizable and clipboard use compatible

## Context

Landing CTAs open a shared accessible modal and copy a locale-provided WeChat id.

## Decision

Use ui/Modal, keep the id in landing.contact.wechatId, and route copying through unwrap.copyText for a non-secure-context fallback.

## Consequences

Operations can change contact copy without markup edits, and copying does not throw when navigator.clipboard is unavailable.

See [archived source comments](archive/source-comments/0217-contact-dialog-keeps-copy-localizable-and-clipboard-use-compatible.md).
