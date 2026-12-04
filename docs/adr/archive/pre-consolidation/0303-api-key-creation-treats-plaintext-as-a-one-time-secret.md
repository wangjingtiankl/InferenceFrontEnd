---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 912406c8acd81e865144dc87f2dc93acbfbb6a6e4f9297caa186441259894405
---

# Frontend ADR-0303: API key creation treats plaintext as a one-time secret

## Context

The page is the single key-management implementation and is also embedded in the Playground. Creation can be entered from an empty list or a same-route return deep link, and the create response is the only opportunity to reveal plaintext.

## Decision

A successful create must include the secret; a row without plaintext is a failure, not success. The reveal stays mounted outside the collapsible form, return URLs are parsed against a dummy origin and constrained to safe local targets, and clipboard failures remain silent and rejection-free.

## Consequences

Dismissing the form must never lose the only copy of a key. Invalid or external return targets must not become navigation targets, clipboard support cannot be assumed, and embedded and standalone key management must retain identical behavior.

See [archived source comments](archive/source-comments/0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md).
