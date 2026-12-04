---
status: accepted
date: 2026-12-04
consolidates:
  - "0013"
  - "0014"
  - "0015"
  - "0016"
  - "0017"
  - "0018"
---

# Frontend ADR-0552: Hooks, nginx runtime, and demo recording foundations

## Context

This domain record consolidates ADR-0013 through ADR-0018. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0013 — Prepare hook installation is a Docker no-op.** Keep scripts/install-hooks.mjs present and exit successfully when git or a checkout is unavailable.
- **ADR-0014 — nginx runtime template substitution.** Pass only intended variables to envsubst and default CSP_CONNECT_SRC to empty so an unset placeholder cannot leak into CSP.
- **ADR-0015 — Mock-only email login keeps the demo recordable.** Show /login, then call the mock-only POST /auth/login route with the seeded account before continuing.
- **ADR-0016 — Demo recording viewport and wall-clock timebase.** Record 1920x1080 at 1:1, anchor t0 to context creation, idle one second, and map frames to t0 + frame/fps; trimming keeps the same offset.
- **ADR-0017 — Repo-owned stale dev-server cleanup.** Inspect command lines, kill only repository-owned listeners, and abort for unrelated processes.
- **ADR-0018 — Dark recording theme for terminal readability.** Launch the recording browser with colorScheme dark.

## Consequences

- **ADR-0013:** Docker installs do not fail for an unavailable hook mechanism; normal clones still configure .githooks. See [archived source comments](archive/source-comments/0013-prepare-hook-installation-is-a-docker-no-op.md).
- **ADR-0014:** Runtime origin changes need environment changes, not rebuilds; missing defaults can emit an invalid literal source. See [archived source comments](archive/source-comments/0014-nginx-runtime-template-substitution.md).
- **ADR-0015:** The route is not a production console auth surface and may be disabled on the real backend; keep it mock-scoped. See [archived source comments](archive/source-comments/0015-mock-only-email-login-keeps-the-demo-recordable.md).
- **ADR-0016:** Viewport, timing, frame-rate, or trim changes require coordinated recorder, schema, and composition updates. See [archived source comments](archive/source-comments/0016-demo-recording-viewport-and-wall-clock-timebase.md).
- **ADR-0017:** Reruns are idempotent without claiming arbitrary listeners; ownership detection must remain conservative. See [archived source comments](archive/source-comments/0017-repo-owned-stale-dev-server-cleanup.md).
- **ADR-0018:** Theme changes must recheck recorded terminal contrast rather than relying on browser defaults. See [archived source comments](archive/source-comments/0018-dark-recording-theme-for-terminal-readability.md).

## Sources

- [ADR-0013 — Prepare hook installation is a Docker no-op](archive/pre-consolidation/0013-prepare-hook-installation-is-a-docker-no-op.md)
- [ADR-0014 — nginx runtime template substitution](archive/pre-consolidation/0014-nginx-runtime-template-substitution.md)
- [ADR-0015 — Mock-only email login keeps the demo recordable](archive/pre-consolidation/0015-mock-only-email-login-keeps-the-demo-recordable.md)
- [ADR-0016 — Demo recording viewport and wall-clock timebase](archive/pre-consolidation/0016-demo-recording-viewport-and-wall-clock-timebase.md)
- [ADR-0017 — Repo-owned stale dev-server cleanup](archive/pre-consolidation/0017-repo-owned-stale-dev-server-cleanup.md)
- [ADR-0018 — Dark recording theme for terminal readability](archive/pre-consolidation/0018-dark-recording-theme-for-terminal-readability.md)
