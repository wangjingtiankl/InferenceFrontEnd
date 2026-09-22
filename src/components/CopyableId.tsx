import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { copyText, shortId, shortIdMiddle, idDisplayProps } from '@/lib/unwrap'
import { IconButton } from '@/components/ui/icon-button'
import { Copy, Check } from '@/components/ui/icon'

type CopyableIdProps = {
  id?: unknown
  value?: unknown
  label?: string
  len?: number
  middle?: boolean
  className?: string
  monoClassName?: string
} & ({ id: unknown } | { value: unknown })

export function CopyableId({ id, value, label, len = 8, middle = false, className, monoClassName }: CopyableIdProps) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const raw = (value ?? id) as unknown
  const full = String(raw ?? '')
  if (!full) return <span className={cn('font-mono text-xs text-enterprise-muted', monoClassName)}>—</span>
  // 截断统一规则：head 截断补「…」明示（避免 dep_llam/evr_judg 式词中硬截读作完整词），
  // middle 模式自带 head…tail；title 始终全量
  const short = middle ? shortIdMiddle(full) : shortId(full, len) + (full.length > len ? '…' : '')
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
      {label ? <span className="font-mono text-xs tabular-nums text-enterprise-muted">{label}</span> : null}
      <span
        className={cn('font-mono text-xs text-enterprise-muted', monoClassName)}
        title={title}
      >
        {short}
      </span>
      <IconButton
        aria-label={copied ? t('common.copied') : t('common.copyId', { id: full })}
        title={full}
        size="sm"
        variant="ghost"
        className="-m-1.5 shrink-0"
        onClick={(e) => {
          e.stopPropagation()
          void handleCopy()
        }}
      >
        {copied ? <Check className="motion-status h-3 w-3 text-enterprise-success" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
      </IconButton>
    </span>
  )
}
