---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c26ced9ca85fb57a5041ff25b78f30bfd936a6ae23902e3387c89964b3c33fd1
---

# Frontend ADR-0487: Announcement action URLs duplicate the console safe-path whitelist

## Context

The mock cannot runtime-import src/, but links must obey the console safety rule.

## Decision

The local verbatim whitelist allows a leading slash and rejects whitespace, backslashes, and protocol-relative URLs.

## Consequences

Mock links cannot bypass console validation; whitelist changes must be mirrored deliberately.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/announcements.ts:21`

```text
/** Same whitelist as src/lib/consolePath.ts — mocks keep zero runtime
 *  imports from src/, so the regex lives here verbatim: leading slash, no
 *  whitespace/backslash, never protocol-relative. */
```
