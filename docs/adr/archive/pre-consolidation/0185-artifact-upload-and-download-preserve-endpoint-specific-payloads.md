---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c7da00b4234467260867240d47ce717ab18c09b5abf2b5c00fda03dac05fced4
---

# Frontend ADR-0185: Artifact upload and download preserve endpoint-specific payloads

## Context

The artifact resource covers flat upload init, explicit multipart digs, and manifest retrieval.

## Decision

Keep flat init payloads flat, unwrap each multipart key explicitly, return the manifest response whole, and bypass apiFetch for presigned downloads.

## Consequences

Upload progress and file lists cannot be corrupted by generic wrapper guesses, and presigned egress retains its separate transport contract.

See [archived source comments](archive/source-comments/0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md).
