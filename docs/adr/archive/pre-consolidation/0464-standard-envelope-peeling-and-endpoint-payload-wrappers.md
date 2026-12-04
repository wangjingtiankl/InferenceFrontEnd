---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0464-standard-envelope-peeling-and-endpoint-payload-wrappers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b9df1a2df3387c1cb9b003d9b4afc58367d8dac3ea3d8267d3e9b588b6aa0830
---

# Frontend ADR-0464: Standard envelope peeling and endpoint payload wrappers

## Context

The contract suites exercise the same transport peel used by the console, then endpoint-specific extraction.

## Decision

Peel only the standard {success,data} envelope. Preserve multi-field payloads and endpoint wrappers for the matching resource fetcher; never infer a wrapper by guessing key names.

## Consequences

Flat objects, nested resource keys, and page objects all survive the peel without field loss or accidental flattening.

See [archived source comments](archive/source-comments/0464-standard-envelope-peeling-and-endpoint-payload-wrappers.md).
