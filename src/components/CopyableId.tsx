import { useState } from 'react'
import { cn } from '@/lib/utils'
import { copyText, shortId, shortIdMiddle, idDisplayProps } from '@/lib/unwrap'
import { IconButton } from '@/components/ui/icon-button'
import { Copy, Check } from '@/components/ui/icon'

type CopyableIdProps = {
  id: unknown
  len?: number
  middle?: boolean
  className?: string
  monoClassName?: string
}

export function CopyableId({ id, len = 8, middle = false, className, monoClassName }: CopyableIdProps) {
  const [copied, setCopied] = useState(false)
  const full = String(id ?? '')
  if (!full) return <span className={cn('font-mono text-xs text-ink-muted', monoClassName)}>—</span>
  const short = middle ? shortIdMiddle(full) : shortId(full, len)
  const { title } = idDisplayProps(full, { len, middle })

  const handleCopy = async () => {
    const ok = await copyText(full)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    }
  }

  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <span
        className={cn('font-mono text-xs text-ink-muted', monoClassName)}
        title={title}
      >
        {short}
      </span>
      <IconButton
        aria-label={copied ? 'Copied' : `Copy ${full}`}
        title={full}
        size="sm"
        variant="ghost"
        className="h-6 w-6 shrink-0"
        onClick={(e) => {
          e.stopPropagation()
          void handleCopy()
        }}
      >
        {copied ? <Check className="h-3 w-3 text-sage" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
      </IconButton>
    </span>
  )
}

export default CopyableId
