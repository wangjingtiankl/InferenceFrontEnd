import * as React from 'react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { AlertTriangle } from '@/components/ui/icon'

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
  const overlayRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    prevFocusRef.current = document.activeElement as HTMLElement | null
    // focus cancel first (safer) then allow keyboard
    const id = window.setTimeout(() => {
      if (cancelRef.current) cancelRef.current.focus()
      else confirmRef.current?.focus()
    }, 0)
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onOpenChange(false)
        onCancel?.()
      }
      if (e.key === 'Enter' && !loading) {
        // Enter confirms when focus is inside dialog
        const active = document.activeElement
        if (overlayRef.current?.contains(active as Node)) {
          e.preventDefault()
          onConfirm()
        }
      }
      if (e.key === 'Tab') {
        // simple focus trap between cancel and confirm
        const focusable = [cancelRef.current, confirmRef.current].filter(Boolean) as HTMLElement[]
        if (focusable.length === 0) return
        const first = focusable[0]!
        const last = focusable[focusable.length - 1]!
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    // lock scroll
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      // return focus
      const prev = prevFocusRef.current
      if (prev && typeof prev.focus === 'function') {
        window.setTimeout(() => prev.focus(), 0)
      }
    }
  }, [open, loading, onCancel, onConfirm, onOpenChange])

  if (!open) return null

  const content = (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      aria-hidden={false}
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={() => {
          onOpenChange(false)
          onCancel?.()
        }}
        className="absolute inset-0 bg-ink/40 backdrop-blur-sm motion-safe:transition-opacity motion-safe:duration-150 motion-reduce:transition-none"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
        className="relative w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-paper-lg motion-safe:transition-all motion-safe:duration-150 motion-reduce:transition-none"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-destructive/20 bg-destructive/10 text-destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="font-serif text-base font-bold leading-5 text-ink">
              {title}
            </h2>
            <p id="confirm-desc" className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-5 text-ink-muted">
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
            onClick={() => {
              onOpenChange(false)
              onCancel?.()
            }}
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
      </div>
    </div>
  )

  return createPortal(content, document.body)
}
