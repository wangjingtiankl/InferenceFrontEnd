import { useState } from 'react'
import { cn } from '@/lib/utils'
import { copyText, shortId, shortIdMiddle, idDisplayProps } from '@/lib/unwrap'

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
  if (!full) return <span className={cn('font-mono text-xs text-[oklch(0.50_0.02_55)]', monoClassName)}>—</span>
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
        className={cn('font-mono text-xs text-[oklch(0.50_0.02_55)] break-all', monoClassName)}
        title={title}
      >
        {short}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? 'Copied' : `Copy ${full}`}
        title={full}
        className="inline-flex h-5 shrink-0 items-center rounded border border-[oklch(0.92_0.01_75)] bg-white px-1.5 font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}

export default CopyableId
