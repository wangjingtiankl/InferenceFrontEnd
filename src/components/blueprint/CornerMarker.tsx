import * as React from 'react'
import { cn } from '@/lib/utils'

export type CornerMarkerProps = React.HTMLAttributes<HTMLDivElement> & {
  size?: number
  thickness?: number
}

/**
 * CornerMarker — aria-hidden corner brackets (enterprise registration marks).
 * Absolute inset-0 with four L-shaped borders. No interactive states; purely decorative.
 * Enterprise Black: border-enterprise-border on dark bg.
 */
export function CornerMarker({
  className,
  size = 14,
  thickness = 1,
  style,
  ...props
}: CornerMarkerProps) {
  const s = `${size}px`
  const borderStyle: React.CSSProperties = {
    ...style,
  }

  // thickness via borderWidth; enterprise hairline border-enterprise-border on enterprise-bg/terminal
  const tClass = thickness === 1 ? 'border-enterprise-border' : 'border-enterprise-border'

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0', className)}
      style={borderStyle}
      {...props}
    >
      {/* top-left */}
      <span
        aria-hidden="true"
        className={cn('absolute left-0 top-0 border-l border-t', tClass)}
        style={{ width: s, height: s }}
      />
      {/* top-right */}
      <span
        aria-hidden="true"
        className={cn('absolute right-0 top-0 border-r border-t', tClass)}
        style={{ width: s, height: s }}
      />
      {/* bottom-left */}
      <span
        aria-hidden="true"
        className={cn('absolute bottom-0 left-0 border-b border-l', tClass)}
        style={{ width: s, height: s }}
      />
      {/* bottom-right */}
      <span
        aria-hidden="true"
        className={cn('absolute bottom-0 right-0 border-b border-r', tClass)}
        style={{ width: s, height: s }}
      />
    </div>
  )
}
