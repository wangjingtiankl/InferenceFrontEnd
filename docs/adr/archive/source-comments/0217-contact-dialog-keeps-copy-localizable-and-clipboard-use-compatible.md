---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0217-contact-dialog-keeps-copy-localizable-and-clipboard-use-compatible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f34fae8e8820df7114ce59eca4958db05b5370529e73bfdb4822c29175688d93
---

# Frontend ADR-0217: Contact dialog keeps copy localizable and clipboard use compatible

## Context

Landing CTAs open a shared accessible modal and copy a locale-provided WeChat id.

## Decision

Use ui/Modal, keep the id in landing.contact.wechatId, and route copying through unwrap.copyText for a non-secure-context fallback.

## Consequences

Operations can change contact copy without markup edits, and copying does not throw when navigator.clipboard is unavailable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ContactModal.tsx:8`, `src/components/ContactModal.tsx:20`, `src/components/ContactModal.tsx:21`

```text
/**
 * Contact dialog for the landing page's sales-assisted CTAs
 * ("预约演示" / "项目咨询" / footer 联系我们). Shows the WeChat id from
 * `landing.contact.wechatId` — a locale string so ops can swap it without
 * touching markup. Same a11y contract as DemoVideoModal via ui/Modal.
 */
// Single clipboard entry point (unwrap.copyText) — non-secure contexts get the
// textarea fallback instead of a TypeError on the missing navigator.clipboard.
```
