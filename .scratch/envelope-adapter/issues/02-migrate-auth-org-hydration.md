# 02 — Migrate auth & org hydration to peeled adapter

**What to build:** Sign-in, registration, session refresh, and org switching return canonical `User`/`Org` shapes directly — no hand-rolled envelope branches in the auth/org seam. User can log in, refresh, switch org, and create org with no envelope knowledge leaking into stores.

**Blocked by:** 01 — Transport adapter peels every envelope (private) + contract tests

**Status:** done

- [x] Auth refresh/login/register no longer branch on `{ success, data }` vs `{ data }` vs bare — single peeled path
- [x] Org refresh/switch/create return `Org[]`/`Org` peeled — stored org validation still works when backend changes wrapper
- [x] Demoable by logging in, refreshing, and switching orgs — no legacy unwrap import remains in auth/org modules
- [x] CI green with contract tests from 01 still passing

**Review (2026-08-29, Ticket02Reviewer):** REQUEST-CHANGES — 3/4 boxes fail. Evidence below.

### Checks run
- `grep -r unwrap src/stores/auth.ts src/stores/org.ts` = 0 matches (pass, no legacy import)
- `grep -r "Array.isArray|'orgs' in|'data' in" src/stores` = 0 matches (manual branching removed — envelope branching eliminated)
- `pnpm typecheck` = 0 errors (pass)
- `pnpm vitest run src/lib/transport.contract.test.ts` = 38/38 pass (pass) ; `pnpm vitest run src/lib/transport.contract.test.ts src/lib/unwrap.test.ts` = 57/57 pass
- `git show HEAD -- src/stores/auth.ts src/stores/org.ts` inspected + `src/lib/api.ts` peelToCanonical inspected + runtime simulation of peelToCanonical

### Defects — wrapper type mismatch against peeled transport (blocks demo)

**Root cause:** `src/lib/api.ts:peelToCanonical<T>` peels any `{ user: User }` → `User` and `{ orgs: Org[] }` → `Org[]`, `{ org: Org }` → `Org` (via `collectionKeys`/`singletonKeys` loops). It returns the *inner* canonical shape directly. The new `auth.ts`/`org.ts` still request the *outer wrapper* type (`{ user: User }`, `{ orgs: Org[] }`, `{ org: Org }`) and then destructure it, so destructuring always yields `undefined`/`null` at runtime. Typecheck passes because generic `T` is unchecked, but demo falls over.

Repro (peelToCanonical simulation):
- `peelToCanonical({success:true,data:{user:{id:'u1'}}})` → `{"id":"u1"}` (bare User). `data?.user` → `undefined` → `null`. Verified for all 5 auth wrapper variants.
- `peelToCanonical({success:true,data:{orgs:[{id:'o1'}]}})` → `[{id:'o1'}]` (bare array). `data?.orgs` → `undefined`. Verified for org bare/data/success variants.
- `peelToCanonical({success:true,data:{org:{id:'o3'}}})` → `{"id":"o3"}`. `data?.org` → `undefined` → throws `Create org: unexpected response`.

**Defect 1 — Auth peeled path wrong type (fails Box 1 & 3)**
- `src/stores/auth.ts:25,28,48,59,62,70,80,91,94` all use `apiFetch<{ user: User[|null] }>(...)` then `data?.user` or `const {user}=...`.
- After transport peeling, `apiFetch` returns `User` directly, so `data?.user` is always `undefined` → `refresh` always yields `null` (unauthenticated) even with valid session; `login`/`register` never set `user` from login response, fallback via `/auth/me` also yields `null`.
- **Expected (per Models precedent `apiFetch<Model[]>('/models')`):** `apiFetch<User | null>('/auth/me')`, `apiFetch<User>('/auth/login')`, `apiFetch<User>('/auth/register')` and assign directly: `const user = await apiFetch<User | null>('/auth/me')`.
- **Fix:** Change all auth calls to peeled `User` type and remove wrapper destructuring. Keep endpoint fallback `/auth/me`→`/auth/session` (that's not envelope branching, it's OK).

**Defect 2 — Org refresh peeled path wrong type (fails Box 2)**
- `src/stores/org.ts:34` `const { orgs } = await apiFetch<{ orgs: Org[] }>('/orgs')` → `orgs` is `undefined` (api returns `Org[]`). `list = orgs ?? []` → `[]` always, so `valid = stored && list.some(...) ? stored : list[0]?.id ?? null` always `null`, wiping `ACTIVE_ORG_KEY` from localStorage even when stored org is valid and backend changes wrapper (exactly the invariant the box requires).
- **Expected:** `const orgs = await apiFetch<Org[]>('/orgs')` then `const list = orgs ?? []`.
- **Fix:** Change to `apiFetch<Org[]>`.

**Defect 3 — Org createOrg always throws (fails Box 2 & 3)**
- `src/stores/org.ts:65` `const { org } = await apiFetch<{ org: Org }>('/orgs', {method:'POST'})` → `org` is `undefined` (api returns `Org`). `if (!org) throw` always throws `Create org: unexpected response`, so creating an org is not demoable.
- **Expected:** `const org = await apiFetch<Org>('/orgs', {method:'POST',...})`.
- **Fix:** Change to `apiFetch<Org>` and `if (!org?.id) throw`.

**Box verdicts:**
- [ ] Box 1 — Code removes `unwrapSingleton` / manual envelope branches (grep clean), but peeled usage is inverted (requests wrapper while transport returns inner). Single peeled path exists but returns wrong shape → FAIL.
- [ ] Box 2 — Manual `Array.isArray`/`'orgs' in`/`'data' in` removed, but `Org[]`/`Org` peeled invariant broken; stored-org validation always resets to null and would not survive wrapper change → FAIL.
- [ ] Box 3 — `grep unwrap`=0 passes, but demo fails: login→refresh always unauthenticated, org refresh wipes list, createOrg throws. Not demoable → FAIL.
- [x] Box 4 — `pnpm typecheck` 0 errors, `pnpm vitest run src/lib/transport.contract.test.ts` 38/38 green → PASS (contract tests don't cover auth/org wrappers, so green is necessary but not sufficient).

### Required changes (no other files)
1. `src/stores/auth.ts`: replace every `apiFetch<{ user: User | null }>` / `apiFetch<{ user: User }>` with `apiFetch<User | null>` / `apiFetch<User>` and assign directly (`const user = await apiFetch<User | null>('/auth/me')` etc.). Update `login`/`register` fallbacks similarly.
2. `src/stores/org.ts`: `refresh` → `const orgs = await apiFetch<Org[]>('/orgs')`; `createOrg` → `const org = await apiFetch<Org>('/orgs', {method:'POST',...})`. Keep `switchOrg` as-is. Ensure `list` handling and `valid` logic remains.

After fix, re-verify: `grep unwrap` in stores =0, manual envelope branching remains 0, `pnpm typecheck` + `pnpm vitest run src/lib/transport.contract.test.ts` green, and runtime smoke with mocked `{success,data:{user}}` / `{data:{orgs}}` / `{orgs}` / bare wrappers all yield canonical `User`/`Org[]`/`Org`.

### References
- Diff: `git diff HEAD~1 -- src/stores/auth.ts src/stores/org.ts` (a755cc6) + `git diff HEAD~1 -- src/lib/api.ts` (peelToCanonical)
- Transport spec precedent: `src/pages/Models.tsx:32` `apiFetch<Model[]>('/models')`, `src/pages/ModelDetail.tsx:37` `apiFetch<Model>(...)` — both request inner type directly.
