import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { IconButton } from '@/components/ui/icon-button'
import { cn } from '@/lib/utils'

export type SlideOverDrawerProps = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  headerExtra?: ReactNode
  footer?: ReactNode
  children: ReactNode
  size?: 'md' | 'lg' | 'xl'
  initialFocusRef?: RefObject<HTMLElement | null>
  className?: string
}

const SIZE_CLS: Record<NonNullable<SlideOverDrawerProps['size']>, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  children,
  size = 'lg',
  initialFocusRef,
  className,
}: SlideOverDrawerProps) {
  const { t } = useTranslation()

  return (
    <Modal
      open={open}
      onClose={onClose}
      label={title}
      backdropLabel={t('common.close')}
      overlayClassName="items-stretch justify-end p-0"
      backdropClassName="bg-black/60 backdrop-blur-[1px]"
      initialFocusRef={initialFocusRef}
      className={cn(
        'flex h-full w-full flex-col border-l border-enterprise-border bg-enterprise-bg shadow-none',
        SIZE_CLS[size],
        className,
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-5 py-4">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="truncate text-base font-semibold tracking-tight text-enterprise-text">{title}</h2>
          {subtitle ? <div className="text-xs leading-5 text-enterprise-muted">{subtitle}</div> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {headerExtra}
          <IconButton
            type="button"
            size="sm"
            onClick={onClose}
            aria-label={t('common.close')}
            className="text-enterprise-muted hover:text-enterprise-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

      {footer ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-enterprise-border bg-enterprise-surface px-5 py-3">
          {footer}
        </div>
      ) : null}
    </Modal>
  )
}
