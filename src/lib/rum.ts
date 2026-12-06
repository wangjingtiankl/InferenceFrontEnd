import { onCLS, onINP, onLCP, type Metric } from 'web-vitals'

let initialized = false

export function initLandingRum() {
  const endpoint = import.meta.env.VITE_RUM_ENDPOINT?.trim()
  if (initialized || !endpoint) return
  initialized = true
  const send = (metric: Metric) => {
    const body = new URLSearchParams({
      name: metric.name,
      value: String(metric.value),
      rating: metric.rating,
      delta: String(metric.delta),
      id: metric.id,
      navigationType: metric.navigationType,
      path: window.location.pathname,
    })
    navigator.sendBeacon(endpoint, body)
  }
  onCLS(send)
  onINP(send)
  onLCP(send)
}
