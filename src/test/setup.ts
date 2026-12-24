if (typeof window !== 'undefined') {
  window.scrollTo = () => {}
  const jsdomMatchMedia = window.matchMedia?.bind(window)
  window.matchMedia = (query: string): MediaQueryList => {
    const noop = () => {}
    if (!jsdomMatchMedia) {
      return {
        matches: false,
        media: query,
        onchange: null,
        addEventListener: noop,
        removeEventListener: noop,
        addListener: noop,
        removeListener: noop,
        dispatchEvent: () => true,
      } as MediaQueryList
    }
    const mql = jsdomMatchMedia(query)
    return Object.assign(mql, {
      addEventListener: typeof mql.addEventListener === 'function' ? mql.addEventListener.bind(mql) : noop,
      removeEventListener: typeof mql.removeEventListener === 'function' ? mql.removeEventListener.bind(mql) : noop,
      addListener: typeof mql.addListener === 'function' ? mql.addListener.bind(mql) : noop,
      removeListener: typeof mql.removeListener === 'function' ? mql.removeListener.bind(mql) : noop,
    })
  }
}
