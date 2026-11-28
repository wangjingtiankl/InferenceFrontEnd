

export type WalkSig = string

export function walkSig(...parts: (string | number | null | undefined)[]): WalkSig {
  return parts
    .map((p) => {
      const s = p === null || p === undefined ? '' : String(p)
      return `${s.length}:${s}`
    })
    .join('|')
}


export type WalkState<T, P extends object = Record<never, never>> = {
  sig: WalkSig
  extra: T[]
  cursor: string | null
  err: string | null
  loading: boolean
} & P

export function startWalk<T, P extends object = Record<never, never>>(
  sig: WalkSig,
  cursor: string | null = null,
  payload?: P,
): WalkState<T, P> {
  return { sig, extra: [], cursor, err: null, loading: false, ...(payload ?? ({} as P)) }
}

export function isCurrentWalk<T, P extends object>(
  state: WalkState<T, P>,
  currentSig: WalkSig,
): boolean {
  return state.sig === currentSig
}


export function beginWalkLoad<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, loading: true, err: null }
}

export function appendWalkPage<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
  page: T[],
  nextCursor: string | null,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, extra: [...state.extra, ...page], cursor: nextCursor, loading: false }
}

export function failWalkLoad<T, P extends object>(
  state: WalkState<T, P>,
  responseSig: WalkSig,
  err: string,
): WalkState<T, P> {
  if (state.sig !== responseSig) return state
  return { ...state, err, loading: false }
}
