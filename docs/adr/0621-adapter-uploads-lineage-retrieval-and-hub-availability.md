---
status: accepted
date: 2026-12-04
consolidates:
  - "0427"
  - "0428"
  - "0429"
  - "0430"
  - "0431"
  - "0432"
---

# Frontend ADR-0621: Adapter uploads, lineage, retrieval, and hub availability

## Context

This domain record consolidates ADR-0427 through ADR-0432. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0427 — Adapter upload progress remains visible during synchronous setup.** Yield or expose progress before synchronous ZIP/metadata setup so the interface does not appear frozen.
- **ADR-0428 — Adapter versions inherit base detection facts with provenance.** Create adapters against a base version and copy its detection facts; label inherited facts beside the adapter instead of presenting them as independent adapter detection.
- **ADR-0429 — Retrieval filenames and downloads follow presigned Blob semantics.** Use originalPath as the visible filename and fetch a presigned URL as a Blob before download. Do not rely on a[download] for a cross-origin object URL or expose blobs/{sha256} as the user filename.
- **ADR-0430 — Retrieval dialog fetch and download lifetimes are bounded.** Mount and fetch only while open, unmount on close, abort in-flight large downloads on unmount, and stop download-all at the first failure.
- **ADR-0431 — Version cards preserve domain labels across responsive layouts.** Keep version labels and row metadata explicit, allow horizontal containment on narrow screens, and preserve distinct hub and adapter states rather than hiding them behind a generic status.
- **ADR-0432 — Hub availability means deployable and retrievable weights.** Treat hub weights as deployable and retrievable when available; there is no pin intermediate state. Retrieval filtering must retain adapter bytes.

## Consequences

- **ADR-0427:** Users receive feedback while local adapter processing runs and can distinguish processing from network failure.
- **ADR-0428:** Parameter and architecture facts remain trustworthy, and adapter bytes never replace base-model evidence.
- **ADR-0429:** Browsers download the intended artifact name and the flow works with backend object storage.
- **ADR-0430:** Repeated opens do not accumulate requests, closing cancels unnecessary work, and partial download-all failures are explicit.
- **ADR-0431:** Users can identify lineage and availability without relying on color or a wide desktop viewport.
- **ADR-0432:** Available models can be acted on immediately and adapter artifacts are not accidentally hidden.

