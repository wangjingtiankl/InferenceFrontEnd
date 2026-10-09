// Scroll downgrade helper — respects prefers-reduced-motion (CSS vars in index.css define durations/easings).
export function motionSafeScrollBehavior(): ScrollBehavior {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'smooth'
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}
