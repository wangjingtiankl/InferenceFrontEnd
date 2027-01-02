---
status: accepted
date: 2026-12-04
consolidates:
  - "0217"
  - "0218"
  - "0219"
  - "0220"
  - "0221"
  - "0222"
---

# Frontend ADR-0586: Contact, identifiers, demo video, errors, and health probes

## Context

This domain record consolidates ADR-0217 through ADR-0222. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0217 — Contact dialog keeps copy localizable and clipboard use compatible.** Use ui/Modal, keep the id in landing.contact.wechatId, and route copying through unwrap.copyText for a non-secure-context fallback.
- **ADR-0218 — Copyable identifiers use one explicit truncation contract.** Use an ellipsis for head truncation, preserve head and tail for middle truncation, and always expose the complete value in the title.
- **ADR-0219 — Demo video is a pre-rendered asset with native accessible controls.** Serve public/media/demo.<lang>.mp4 directly, rely on ui/Modal for focus and dismissal, disable autoplay, and use native controls because the recording has no subtitle track.
- **ADR-0220 — Error-boundary tests opt into React 19 act and suppress expected crash logging.** Set the React act environment explicitly and silence only expected componentDidCatch/React caught-error output.
- **ADR-0221 — Route error boundary preserves chrome, correlation, and recovery.** Keep the fallback in a function component for hooks, surface request ids, emit a fire-and-forget dogfood beacon, and key the boundary by pathname while preserving same-path search state.
- **ADR-0222 — Health probe calls the root ready endpoint without org scoping.** Call /ready literally and use a plain non-org query key; buildUrl owns the root-probe exemption.

## Consequences

- **ADR-0217:** Operations can change contact copy without markup edits, and copying does not throw when navigator.clipboard is unavailable.
- **ADR-0218:** Users can distinguish partial identifiers without mistaking them for complete values.
- **ADR-0219:** The public bundle carries no Remotion runtime, playback starts only on request, and dialog behavior stays consistent.
- **ADR-0220:** Tests exercise real error-boundary behavior without false environment failures or noisy expected logs.
- **ADR-0221:** Failures are reportable, navigation can recover a wedged route, and Retry handles same-path failures.
- **ADR-0222:** The health check neither acquires an org nor violates the API URL boundary.

