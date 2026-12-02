import * as React from 'react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { AlertTriangle, Info } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { cn } from '@/lib/utils'

export const CONFIRM_TOKEN = {
  revoke: 'REVOKE',
  rotate: 'ROTATE',
  cancel: 'CANCEL',
  release: 'RELEASE',
  delete: 'DELETE',
} as const

type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: 'destructive' | 'default'
  requirePhrase?: string
  loading?: boolean
  onConfirm: () => void
  onCancel?: () => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  variant = 'destructive',
  requirePhrase,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps): React.ReactElement | null {
  const { t } = useTranslation()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const phraseRef = useRef<HTMLInputElement>(null)
  const [phrase, setPhrase] = useState('')

  const gate = open ? (requirePhrase ?? '') : null
  const [lastGate, setLastGate] = useState<string | null>(gate)
  if (gate !== lastGate) {
    setLastGate(gate)
    setPhrase('')
  }

  const tier3 = requirePhrase !== undefined
  const token = (requirePhrase ?? '').trim()
  const phraseOk =
    !tier3 || (token.length > 0 && phrase.trim().toLowerCase() === token.toLowerCase())
  const canConfirm = !loading && phraseOk
  const danger = variant === 'destructive'

  const resolvedConfirmText = confirmText ?? t('common.confirm')
  const resolvedCancelText = cancelText ?? t('common.cancel')

  const close = () => {
    if (loading) return
    onOpenChange(false)
    onCancel?.()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      labelledBy="confirm-title"
      describedBy="confirm-desc"
      initialFocusRef={tier3 ? phraseRef : cancelRef}
      onKeyDown={(e, dialog) => {
        if (e.key === 'Enter' && canConfirm && dialog?.contains(document.activeElement)) {
          const active = document.activeElement
          const activatesOnEnter =
            active instanceof HTMLElement &&
            active.matches('button, a[href], summary, input[type="submit"], input[type="button"], input[type="image"], input[type="reset"]')
          if (!activatesOnEnter) {
            e.preventDefault()
            onConfirm()
          }
        }
      }}
      className="w-full max-w-md rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-none motion-safe:transition-all motion-safe:duration-fast motion-reduce:transition-none"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border',
            variant === 'destructive'
              ? 'border-enterprise-danger/20 bg-enterprise-danger/10 text-enterprise-danger'
              : 'border-enterprise-border bg-enterprise-raised text-enterprise-muted',
          )}
        >
          {variant === 'destructive' ? (
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Info className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="confirm-title" className="text-base font-semibold leading-5 tracking-tight text-enterprise-text">
            {title}
          </h2>
          <p
            id="confirm-desc"
            className={cn(
              'mt-1.5 whitespace-pre-wrap break-words text-xs leading-5',
              danger ? 'text-enterprise-danger' : 'text-enterprise-muted',
            )}
          >
            {description}
          </p>
        </div>
      </div>

      {tier3 ? (
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Label
              htmlFor="confirm-phrase"
              className={danger ? 'text-enterprise-danger' : 'text-enterprise-muted'}
            >
              {t('common.confirmPhraseLabel')}
            </Label>
            <code className="rounded-control border border-enterprise-border bg-enterprise-raised px-1.5 py-0.5 font-mono text-xs text-enterprise-text">
              {requirePhrase}
            </code>
          </div>
          <Input
            id="confirm-phrase"
            ref={phraseRef}
            value={phrase}
            placeholder={requirePhrase}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setPhrase(e.target.value)}
            className="font-mono"
          />
        </div>
      ) : null}

      <div className="mt-6 flex justify-end gap-2">
        <Button
          ref={cancelRef}
          type="button"
          variant="outline"
          disabled={loading}
          onClick={close}
        >
          {resolvedCancelText}
        </Button>
        <Button
          type="button"
          variant={variant === 'destructive' ? 'destructive' : 'default'}
          loading={loading}
          disabled={!canConfirm}
          onClick={() => onConfirm()}
        >
          {resolvedConfirmText}
        </Button>
      </div>
    </Modal>
  )
}
