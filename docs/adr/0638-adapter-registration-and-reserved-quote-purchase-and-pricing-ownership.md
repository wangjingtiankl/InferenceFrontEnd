---
status: accepted
date: 2026-12-04
consolidates:
  - "0529"
  - "0530"
  - "0531"
  - "0532"
  - "0533"
  - "0534"
---

# Frontend ADR-0638: Adapter registration and reserved quote, purchase, and pricing ownership

## Context

This domain record consolidates ADR-0529 through ADR-0534. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0529 — Version registration is LoRA-adapter-only and inherits base detection facts.** Only blobs + fine_tune + parentVersionId is legal; manifest is server-assembled and unknown blob means upload never completed. Adapter needs available detected same-model parent and inherits detection verbatim, keeping base detectedAt. Synchronous detection makes born version available.
- **ADR-0530 — Reserved quotes accept requirements, return verdicts, and bind the declaration to the version arm.** Buyer declares model, speed, context and concurrency for an opaque frozen handle. Purchase needs no plan/idempotency key. Quote always returns 200 for verdicts/reasons/counterfactuals; only malformed 400 or unknown model/version 404 is transport failure. Version family selects speech/token arm and wrong arm is 400. No machine crosses.
- **ADR-0531 — Sellable reserved quotes publish rounded rungs, full echoes, tiers, and startup evidence.** Declarations round up to sold rungs; echo carries full priced model/version/declaration. Four all-inclusive tiers run day/week/month/quarter and are available without warm-up. Startup class/window have no machine or ready time because quote has no anchor.
- **ADR-0532 — Reserved purchase handles are opaque, tenant-safe, replay-safe, and drift-safe.** Unknown, expired and foreign handles share one failure. Same handle/duration/name replays original deployment without second debit; drifted payload is refused and spent handle cannot start a new order.
- **ADR-0533 — Reserved purchase debits strictly before creation and starts provisioning immediately.** Project gate applies; price comes only from quote. Name check, strict debit, create occur in order, so refusal leaves no row/handle/ledger. Client never renames arrangement. Payment starts provisioning in purchase. Machine facts stay internal; declared promise freezes and replay ledger marks handle spent.
- **ADR-0534 — Reserved pricing has one owner and production-shaped ladders and duration economics.** One function prices rungs/duration so preview equals bill. Token and speech arms use powers-of-two round-up ladders; speech has no context and family selects arm. Duration multipliers decay while total grows approximately linearly. Base rate is mock-owned, handles last 30 minutes single-use, and renewal reads bought quote price.

## Consequences

- **ADR-0529:** Unsupported bodies are refused and adapter facts reflect the base, not a new measurement.
- **ADR-0530:** Wizard renders unsellability and never sends machine or redundant key fields.
- **ADR-0531:** Preview and billing share the rounded promise and UI invents no ready timestamp.
- **ADR-0532:** Retries are safe, handle existence is hidden, and changed declarations need a new quote.
- **ADR-0533:** No free/half-created purchase, one UI request, tenant sees only promise.
- **ADR-0534:** Surfaces stay financially consistent without machine pricing.

