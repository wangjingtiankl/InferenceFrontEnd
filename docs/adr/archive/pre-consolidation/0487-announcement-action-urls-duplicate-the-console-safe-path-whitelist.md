---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bfc17413552c03ebc9999006500a2d7ac9525b3e01d937f541d1126fda3f7da6
---

# Frontend ADR-0487: Announcement action URLs duplicate the console safe-path whitelist

## Context

The mock cannot runtime-import src/, but links must obey the console safety rule.

## Decision

The local verbatim whitelist allows a leading slash and rejects whitespace, backslashes, and protocol-relative URLs.

## Consequences

Mock links cannot bypass console validation; whitelist changes must be mirrored deliberately.

See [archived source comments](archive/source-comments/0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md).
