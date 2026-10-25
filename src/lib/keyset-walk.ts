// The keyset walk — the single source of truth for "load more" over a
// cursor-paginated list.
//
// A walk is "page 1 plus the pages I appended". The backend's cursor is a
// position inside a snapshot, so a walk belongs to exactly ONE thing (an org,
// a filter set, a date range — whatever the list's identity is made of). If the
// walk moves on while a page is still in flight, that page serves a list that
// is no longer on screen: appending it would mix two lists under one header
// and would advance a cursor that no longer exists.
//
// This module owns that identity and the ONE rule that follows from it —
// a response may only touch the walk that is still current. It is a pure leaf
// (no React, no imports): each call site keeps its own useState shell and asks
// this module for the decision.
//
// Three call sites share it, and they used to carry three verbatim copies of
// the same logic (the audit trail, the notification inbox, the billing
// inference lines). Two of them had the identity guard; the third did not, so
// a filter change during an in-flight "load more" mixed the old rows into the
// new table and overwrote the new cursor with the old one. One owner, one
// shape, one rule.

// ---------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------

/** Which walk a piece of state belongs to. */
export type WalkSig = string

/**
 * Build a walk's identity from the things that, when changed, start a new walk.
 * `null`/`undefined` collapse to '' so an absent org reads the same as an
 * empty one — an org-scoped list has no walk until an org exists.
 *
 * Each part carries its own length, so the parts are unambiguous: a filter
 * value that happens to contain the separator cannot collide with a different
 * split of the same parts. (The audit filters are free text from the URL, so
 * this is a real input, not a theoretical one.)
 */
export function walkSig(...parts: (string | number | null | undefined)[]): WalkSig {
  return parts
    .map((p) => {
      const s = p === null || p === undefined ? '' : String(p)
      return `${s.length}:${s}`
    })
    .join('|')
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

/**
 * The walk's state. `extra` holds the pages appended beyond page 1; `cursor`
 * is what the next "load more" asks with.
 *
 * `P` is the walk's own payload — state that belongs to the walk but is not
 * walk mechanics (the billing lines carry the snapshot pair they must echo
 * back). It rides in the same object so a walk can never hold a fresh cursor
 * beside a stale payload.
 */
export type WalkState<T, P extends object = Record<never, never>> = {
  /** Which walk this state belongs to. */
  sig: WalkSig
  /** The pages appended beyond page 1, in order. */
  extra: T[]
  /** The cursor to ask with next; null = no more pages. */
  cursor: string | null
  /** The error of a failed "load more". */
  err: string | null
  /** A "load more" is in flight. */
  loading: boolean
} & P

/**
 * A fresh walk: nothing appended yet, no error, no load in flight.
 *
 * The payload travels with the walk — `startWalk` is how a walk begins and how
 * a refetched page 1 restarts one (the appended pages are dropped, because
 * they belong to the page 1 that was replaced).
 */
export function startWalk<T, P extends object = Record<never, never>>(
  sig: WalkSig,
  cursor: string | null = null,
  payload?: P,
): WalkState<T, P> {
  return { sig, extra: [], cursor, err: null, loading: false, ...(payload ?? ({} as P)) }
}

/**
 * Is the state on screen still the current walk? A walk whose identity no
 * longer matches belongs to a list that has moved on — its pages must not be
 * rendered under the new header.
 */
export function isCurrentWalk<T, P extends object>(
  state: WalkState<T, P>,
  currentSig: WalkSig,
): boolean {
  return state.sig === currentSig
}

// ---------------------------------------------------------------------------
// The guarded transitions
// ---------------------------------------------------------------------------

/**
 * Mark a "load more" as in flight — only while this walk is still current.
 * A request that belongs to a walk that has moved on must not put the UI into
 * a loading state it can never leave.
 */
export function beginWalkLoad<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, loading: true, err: null }
}

/**
 * Append a page and advance the cursor — only while this walk is still
 * current. A page that arrives after the walk moved on is dropped, not merged:
 * that is what keeps ONE list under ONE header.
 */
export function appendWalkPage<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
  page: T[],
  nextCursor: string | null,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, extra: [...state.extra, ...page], cursor: nextCursor, loading: false }
}

/**
 * Record a failed "load more" — only while this walk is still current. An
 * error from a walk that has moved on belongs to a list nobody is looking at.
 */
export function failWalkLoad<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
  err: string,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, err, loading: false }
}
