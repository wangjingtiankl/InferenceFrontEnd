import { useId } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/input'

/** a11y ids/attrs handed to the control via the render-prop children signature */
export type FieldA11y = {
  /** space-separated ids for aria-describedby (hint + error) */
  describedBy?: string
  /** true while error is set — wire to aria-invalid on the control */
  invalid: boolean
  errorId?: string
  hintId?: string
}

type FieldProps = {
  label: string
  htmlFor?: string
  required?: boolean
  hint?: string
  error?: string
  /**
   * The control — either a node or a render prop receiving { describedBy,
   * invalid, errorId, hintId } to wire aria-describedby / aria-invalid.
   */
  children: ReactNode | ((a11y: FieldA11y) => ReactNode)
  className?: string
}

/**
 * Field wrapper: Label + control + hint + error (role=alert).
 * Error replaces the hint line and is announced via role="alert"; callers get
 * a stable errorId/describedBy through the render-prop signature.
 */
export function Field({ label, htmlFor, required = false, hint, error, children, className }: FieldProps) {
  const { t } = useTranslation()
  const uid = useId()
  const hintId = hint ? `field-${uid}-hint` : undefined
  const errorId = error ? `field-${uid}-error` : undefined
  const a11y: FieldA11y = {
    describedBy: [error ? undefined : hintId, errorId].filter(Boolean).join(' ') || undefined,
    invalid: !!error,
    errorId,
    hintId,
  }

  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <>
            {' '}
            <span aria-hidden="true" className="text-enterprise-danger">
              *
            </span>
            <span className="sr-only">{t('common.required')}</span>
          </>
        ) : null}
      </Label>
      {typeof children === 'function' ? children(a11y) : children}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-enterprise-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-enterprise-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
