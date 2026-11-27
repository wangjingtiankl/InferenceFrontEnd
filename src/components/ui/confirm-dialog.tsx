import * as React from 'react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { AlertTriangle, Info } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { cn } from '@/lib/utils'

/**
 * The typed tokens the irreversible actions ask for.
 *
 * Locale-INDEPENDENT on purpose: the token is a verb the operator has to
 * MEAN, not a sentence — the same token works in both languages, so the
 * muscle memory survives a locale switch and a runbook screenshot stays
 * valid.
 */
export const CONFIRM_TOKEN = {
  /** Revoking a key breaks live traffic immediately; there is no restore. */
  revoke: 'REVOKE',
  /** Cancelling a training job burns the compute it already spent. */
  cancel: 'CANCEL',
  /** Releasing an endpoint is terminal: it stops serving, its capacity is
   *  recycled, and the only way back is a new purchase (gh #79). */
  release: 'RELEASE',
  /** Soft-deleting a model removes it from every list and picker. The backend
   *  keeps the row, but the platform publishes no restore route, so from the
   *  console the only way back is to register the model again. */
  delete: 'DELETE',
} as const

/**
 * The confirmation tiers — how much friction a blast radius earns.
 *
 *  · TIER 2 (the default): a modal, the resource's name and the consequence.
 *    Bounded blast radius, reversible, or trivially rebuilt.
 *  · TIER 3 (strengthened): the modal PLUS a token the operator must TYPE
 *    (`requirePhrase`). Only for actions that cannot be undone — a revoked
 *    API key breaks live traffic the moment it lands, a cancelled training
 *    job burns the compute it already spent and drops the unsaved progress.
 *    The token gates the confirm button AND the Enter shortcut, and it is
 *    cleared every time the dialog opens.
 *
 * There is deliberately NO tier 1 (one-click delete + undo toast): an undo
 * the platform cannot perform would be a lie. The backend exposes no
 * restore/undo route for the resources this dialog guards, and the Toast
 * primitive has no action slot to hang one on.
 */
type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  /**
   * The visual tier: 'destructive' warns (a red triangle + a destructive
   * button), 'default' stays neutral for actions that are not destructive —
   * a role change, a purchase. It says nothing about the friction: that is
   * `requirePhrase`.
   */
  variant?: 'destructive' | 'default'
  /**
   * Tier 3 — the token the operator must type before the confirm unlocks.
   * An empty token fails CLOSED: the gate never unlocks on a blank phrase,
   * so a mis-wired caller cannot turn tier 3 into tier 2.
   */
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
  confirmText = 'Confirm',
  cancelText = 'Cancel',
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

  // The token gate resets every time the dialog opens — a phrase typed for
  // one action must never carry over to the next. The reset happens DURING
  // the render that opens the dialog (React's "adjust state when a prop
  // changes" pattern): a passive effect would let the reopen commit once
  // with the old token still in the field and the confirm button already
  // enabled. The gate is the token itself, so a different token mid-dialog
  // resets it too.
  const gate = open ? (requirePhrase ?? '') : null
  const [lastGate, setLastGate] = useState<string | null>(gate)
  if (gate !== lastGate) {
    setLastGate(gate)
    setPhrase('')
  }

  const tier3 = requirePhrase !== undefined
  const token = (requirePhrase ?? '').trim()
  // Fail CLOSED: an empty token must never unlock the gate — a blank
  // `requirePhrase` would otherwise confirm the action without typing
  // anything at all.
  const phraseOk =
    !tier3 || (token.length > 0 && phrase.trim().toLowerCase() === token.toLowerCase())
  const canConfirm = !loading && phraseOk
  // The COLOURS follow `variant` (the visual tier), never the friction:
  // `variant="default"` is a non-destructive action and wears no danger.
  const danger = variant === 'destructive'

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
      initialFocusRef={tier3 ? phraseRef : cancelRef}
      onKeyDown={(e, dialog) => {
        // Enter confirms when focus is inside the dialog (the Tab trap lives
        // in Modal) — but elements that activate on Enter natively (buttons,
        // links, summary, submit-type inputs) keep their own click, so a
        // focused Cancel still cancels. `canConfirm` carries the token gate:
        // Enter must NOT be a way around typing the phrase.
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
          {cancelText}
        </Button>
        <Button
          type="button"
          variant={variant === 'destructive' ? 'destructive' : 'default'}
          loading={loading}
          disabled={!canConfirm}
          onClick={() => onConfirm()}
        >
          {confirmText}
        </Button>
      </div>
    </Modal>
  )
}
