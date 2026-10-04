---
last-verified: 2026-09-30
verified-against: d0f7ac4d012d07614488635e07e5ac77a0548929
status: retired — point-in-time security review (2026-09-30); archived to docs/archive/ after triage, kept for reference, not a living spec
scope: F:\InferenceFrontEnd only (backend boundary is F:\InferenceAndTrain, out of scope)
---

# Security Best-Practices Review — InferenceFrontEnd

Reviewed against the React/TS frontend + general web frontend security specs (OWASP XSS/CSRF/CSP/HTML5/File-Upload/NPM cheat sheets, MDN CSP/SRI/Trusted Types/postMessage guidance). Active audit mode: every `src/`, `public/`, `mock/`, `index.html`, `nginx.conf`, `vite.config.ts`, and env surface swept with the high-signal patterns (DOM XSS sinks, dynamic code execution, navigation/redirect sinks, web storage, raw `fetch`, `postMessage`, `target=_blank`, CSP delivery, dependency hygiene).

## Executive summary

**No Critical or High findings.** The codebase follows secure-by-default patterns unusually well: header-delivered CSP with `script-src 'self'` (no inline/eval scripts anywhere), zero third-party scripts, self-hosted fonts, fully centralized network transport, HttpOnly-cookie sessions with single-flight refresh, session-scoped gateway keys with complete teardown, and a deliberately disciplined error beacon. Three Low findings (all defense-in-depth — none currently exploitable given the CSP and data sources) and five informational notes follow.

---

## Low severity (defense-in-depth — fix when convenient)

### L-1 — Server-provided URL rendered as `href` without scheme validation
- **Rule:** REACT-URL-001 / JS-URL-002
- **Location:** `src/pages/DeploymentDetail.tsx:237`
- **Evidence:** `<a href={d.endpointUrl} target="_blank" rel="noreferrer">` where `d.endpointUrl` is an API string, rendered as-is.
- **Impact:** If a backend defect or tampered response ever delivered a `javascript:`/`data:` URI, clicking the endpoint link would execute script in the console's origin. **Currently mitigated**: the shipped CSP (`nginx.conf`, `script-src 'self'`, no `unsafe-inline`) blocks `javascript:` URL navigation in modern browsers, and `endpointUrl` is a backend-minted gateway address — so exploitation requires the API itself to be hostile.
- **Fix (minimal):** Guard before rendering — parse with `new URL(url)`, accept only `https:`/`http:`, otherwise render the string as plain text (no anchor). ~5 lines; no behavior change for valid URLs.

### L-2 — Checkout redirect navigates to an API-provided URL without validation
- **Rule:** REACT-REDIRECT-001 / REACT-NET-001
- **Location:** `src/pages/billing/useWallet.ts:128-131` (`window.location.assign(checkout.url)`; type documented in `src/lib/resources/billing.ts:100-104` as the Alipay cashier redirect)
- **Impact:** `checkout.url` is backend-controlled and navigated to on a success toast. A backend bug/compromise could redirect the paying user to an arbitrary origin in a money flow — the classic redirect-abuse setup (phishing continuity). Trust is reasonable (same trust as every other API response), but this is the one place a response field drives a full-page navigation.
- **Fix (minimal):** In the `onSuccess` handler, `new URL(checkout.url)` and require `protocol === 'https:'` before `location.assign`; else toast the top-up error path. If you want it strict, allowlist the Alipay cashier hosts — but an https-scheme check is the pragmatic guard that survives cashier-domain changes.

### L-3 — Gateway `sk-*` API keys live in `sessionStorage` (accepted-risk — keep, document)
- **Rule:** REACT-AUTH-001 / JS-STORAGE-001
- **Location:** `src/lib/utils.ts:19-41` (`togence:api-key:{orgId}` via `src/lib/storageKeys.ts`)
- **Impact:** Any JS executing in the origin can read the keys — the standard XSS-exfiltration concern for Web Storage. This is **correctly treated as an accepted-risk in the design**: keys are written only on explicit Save/create (never implicitly on run), scoped per org, die with the tab (sessionStorage), and `teardownSession()` (`src/lib/session.ts:20-28`) wipes them plus the `togence:mpu:*` resume entries on logout/session-loss/account-switch.
- **Why it's acceptable here:** The realistic exfiltration path (XSS) is squeezed shut: `script-src 'self'` CSP, zero third-party JS, no unsanitized HTML sinks (see I-2). Recommendation: no code change — record the accepted-risk and its rationale in `docs/` (or `frontend-contract.md` §2) so a future contributor doesn't "fix" it by moving keys to localStorage.

---

## Informational (notes / hardening opportunities)

### I-1 — CSP posture: strong; `style-src 'unsafe-inline'` is the only concession
`nginx.conf:16-21` delivers a real policy via headers (repeated correctly in every nested `location` — the `add_header` inheritance trap is handled): `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` + `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Source maps are built but 404'd publicly (`location ~ \.map$`). The single `unsafe-inline` is in `style-src` only — required by React inline `style` props and the no-flash theme boot (`public/theme-init.js` sets `style.colorScheme`; it stays an external file precisely to satisfy `script-src 'self'`). Accepted and common; no action.

### I-2 — The one `dangerouslySetInnerHTML` is correctly implemented; pin the invariant
`src/components/JsonViewer.tsx:52-58,175`: the JSON string is HTML-escaped **first** (`escapeHtml`, line 55), the user search query is regex-metacharacter-escaped (line 56), and the only injected markup is a constant `<mark>` wrapper (line 57). Order is right; no injection path exists. It is also the repo's only raw-HTML sink (grep-verified: no `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`DOMParser`/`eval`/`new Function` anywhere). Suggest a one-line comment stating the escape-then-wrap invariant so a future edit doesn't reorder it. If you ever want belt-and-suspenders, CSP `require-trusted-types-for 'script'` in report-only mode is the next step — low priority given the single, correct sink.

### I-3 — CSRF posture is server-owned; verify at the backend boundary
`apiFetch` authenticates state-changing requests with `credentials:'include'` + HttpOnly `session` cookie (`src/lib/api.ts:238`) and no CSRF token — standard for this architecture, but it makes the cookie's `SameSite` attribute and any backend Origin/Referer checks the real CSRF control, and neither is visible in this repo. Same-origin deployment (the shipped topology) plus `SameSite=Lax`/`Strict` covers it; confirm at `F:\InferenceAndTrain`, especially because the cross-origin deployment mode documented in `.env.example`/`docs/deploy.md` requires `SameSite=None`, which removes that free layer.

### I-4 — `buildUrl`'s absolute-URL escape hatch
`src/lib/api.ts:68-69` lets any `path` starting with `http` bypass `API_BASE`. Today every caller passes constant paths from `src/lib/resources/*`, so this is unused headroom — but it's the one line that could someday send `credentials:'include'` to a non-allowlisted origin (REACT-NET-001). Consider asserting same-origin (or deleting the branch) when convenient.

### I-5 — hub-import is a backend SSRF surface (out of frontend scope)
`src/lib/resources/hubImport.ts:18-27` forwards a user-supplied ModelScope URL/repo id to `POST /hub-import/models`; the backend performs the fetch. Nothing to fix in this repo; flag to the backend team that `source` needs scheme/host allowlisting server-side.

---

## Verified strengths (no action)

- **No secret exposure:** `VITE_*` vars are non-secret config only (`API_BASE`, feature flags); the demo key is baked into the bundle **only** when `VITE_MOCK=true` (`vite.config.ts` `__MOCK_DEMO_KEY__` → `''` otherwise); `.env` is gitignored; `mock/db.ts` plaintext passwords are demo-seed-only and labeled as such.
- **Transport centralization:** raw `fetch` exists only in `src/lib/api.ts` (the two wrappers) and the beacon (`src/lib/report.ts:108`); gateway calls run `credentials:'omit'` (dual-auth isolation), control-plane calls are cookie-only.
- **Error beacon discipline:** `report.ts` sends pathname only (never query — orgId can ride it), never request/response bodies or storage values, suppresses wire-error text to a fixed `name: code (HTTP status)` label, and self-throttles/dedups (50/session, 20/min).
- **Untrusted-input handling:** referral codes are uuid-regex-gated and attribution sources slug-sanitized with a channel whitelist (`src/lib/acquisition.ts:43-120`); Playground's `?tab=` is allowlist-checked (`src/pages/Playground.tsx:50-52`); `?topup=` is numeric-regex + clamped (`useWallet.ts:47-54`); announcement bodies render as JSX text only.
- **Links:** every `target="_blank"` in the repo carries `rel="noreferrer"` (grep-verified).
- **Supply chain:** pnpm lockfile v9 + `--frozen-lockfile` install, tiny dependency set (react, router, query, zustand, i18next, hash-wasm, lucide), no markdown/HTML-rendering libs, no tag managers, fonts self-hosted; `pnpm verify` gates tokens/types/tests/contract-drift on push.
- **Org isolation:** orgId injected only via `apiFetch({orgId})`/`buildUrl`, `OrgRouteGate` validates page-URL `?orgId=` against membership; cross-org answers are 404 by backend contract.

---

## Fixes applied (2026-10-01, uncommitted at write time)

| Finding | Change |
|---|---|
| L-1 | `safeHttpUrl()` added to `src/lib/utils.ts` (http/https-only navigation targets; unit tests in `src/lib/utils.test.ts`). `src/pages/DeploymentDetail.tsx` renders `endpointUrl` as a link only when it passes the guard; a refused value degrades to inert muted text at the same spot. |
| L-2 | `safeCheckoutTarget()` added to `src/pages/billing/useWallet.ts` (console-relative path via `toConsolePath`, or absolute https; unit tests in `useWallet.test.tsx`). The top-up `onSuccess` refuses to navigate on a refused wire value and shows the top-up error toast instead. |
| L-3 | Accepted-risk + containment rationale documented in `frontend-contract.md` §2.2 (stamps bumped per docs governance). No code change, by design. |
| I-2 | Escape-then-wrap invariant pinned in a comment at the `src/components/JsonViewer.tsx` sink. |
| I-3 | Largely closed by existing doc evidence: `frontend-contract.md` §2.1 already specifies `SameSite=Lax` on the session cookie. The cross-origin deploy mode caveat (§5/`docs/deploy.md`) remains a server-side concern. |
| I-4 | `buildUrl` (`src/lib/api.ts`) now refuses absolute and protocol-relative paths loudly, before any fetch, instead of silently forwarding them with `credentials:'include'`; covered by a new transport contract test asserting `fetch` is never called. |
| I-1, I-5 | No action by design (required CSP concession; backend-repo SSRF surface — flag to the `F:\InferenceAndTrain` team). |
