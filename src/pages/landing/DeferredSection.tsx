import { useEffect, useRef, useState, type ReactNode } from 'react'

export function DeferredSection({
  id,
  children,
  minHeight = 640,
  forceVisible = false,
  onRendered,
}: {
  id?: string
  children: ReactNode
  minHeight?: number
  forceVisible?: boolean
  onRendered?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  const isVisible = forceVisible || visible

  useEffect(() => {
    if (isVisible) onRendered?.()
  }, [isVisible, onRendered])

  useEffect(() => {
    if (isVisible) return
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setVisible(true)
        observer.disconnect()
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [isVisible])

  if (isVisible) return <>{children}</>

  return <div id={id} ref={ref} className={id ? 'scroll-mt-20' : undefined} style={{ minHeight }} />
}
