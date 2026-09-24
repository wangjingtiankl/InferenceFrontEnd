import * as React from 'react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { AlertTriangle } from '@/components/ui/icon'
import { Modal } from '@/components/ui/modal'

type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: 'destructive' | 'default'
  loading?: boolean
  onConfirm: () => void
  onCancel?: () => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'destructive',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps): React.ReactElement | null {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const close = () => {
    onOpenChange(false)
    onCancel?.()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      labelledBy="confirm-title"
      describedBy="confirm-desc"
      initialFocusRef={cancelRef}
      onKeyDown={(e, dialog) => {
        // Enter confirms when focus is inside the dialog (Tab trap lives in Modal) —
        // but elements that activate on Enter natively (buttons, links, summary,
        // submit-type inputs) keep their own click, so a focused Cancel still cancels.
        if (e.key === 'Enter' && !loading && dialog?.contains(document.activeElement)) {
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
      className="w-full max-w-md rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-none motion-safe:transition-all motion-safe:duration-150 motion-reduce:transition-none"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 text-enterprise-danger">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="confirm-title" className="text-base font-semibold leading-5 tracking-tight text-enterprise-text">
            {title}
          </h2>
          <p id="confirm-desc" className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-5 text-enterprise-muted">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button
          ref={cancelRef}
          type="button"
          variant="outline"
          disabled={loading}
          onClick={close}
        >
          {cancelText}
        </Button>
        <Button
          ref={confirmRef}
          type="button"
          variant={variant === 'destructive' ? 'destructive' : 'default'}
          loading={loading}
          onClick={() => onConfirm()}
        >
          {confirmText}
        </Button>
      </div>
    </Modal>
  )
}
