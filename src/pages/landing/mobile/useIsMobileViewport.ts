import { useEffect, useState } from 'react'

const MOBILE_QUERY = '(max-width: 1023px)'

function readMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(query).matches
}

export function useIsMobileViewport(query = MOBILE_QUERY): boolean {
  const [matches, setMatches] = useState<boolean>(() => readMatch(query))

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(query)
    const sync = () => setMatches(mql.matches)
    sync()
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', sync)
      return () => mql.removeEventListener('change', sync)
    }
    mql.addListener(sync)
    return () => mql.removeListener(sync)
  }, [query])

  return matches
}
