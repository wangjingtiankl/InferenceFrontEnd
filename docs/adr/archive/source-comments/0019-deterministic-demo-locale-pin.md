---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0019-deterministic-demo-locale-pin.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b4e8838461cbd2b002da9ff796e6036f3b6d2221e558af3ebd1b1ac9445b4226
---

# Frontend ADR-0019: Deterministic demo locale pin

## Context

The recording must not inherit a developer locale or persisted language preference.

## Decision

Set LOCALE_KEY to zh in an init script before the app reads it.

## Consequences

Renaming the key requires updating the recorder or the Chinese master can start in another language.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:165`

```text
// Pin UI language deterministically (src/i18n/config.ts LOCALE_KEY)
```
