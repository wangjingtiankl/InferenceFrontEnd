import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { ApiError } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'

export function PhoneAuthForm({ mode, onDone }: { mode: 'login' | 'register'; onDone: () => void }) {
  const { t } = useTranslation()
  const { sendPhoneCode, loginWithPhone, registerWithPhone } = useAuth()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [sent, setSent] = useState<{ phone: string; devCode?: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [err, setErr] = useState<{ message: string; debug?: string } | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  useEffect(() => {
    if (err) errorRef.current?.focus()
  }, [err])

  const normalizedPhone = phone.replace(/[\s-]/g, '')
  const validPhone = /^\+?[1-9]\d{7,14}$/.test(normalizedPhone)
  const validCode = /^\d{4,8}$/.test(code.trim())

  async function sendCode(e: React.MouseEvent) {
    e.preventDefault()
    if (!validPhone || sending || resendIn > 0) return
    setErr(null)
    setSending(true)
    try {
      const res = await sendPhoneCode(normalizedPhone)
      setSent({ phone: res.phone, devCode: res.devCode })
      setResendIn(60)
      codeRef.current?.focus()
    } catch (ex) {
      const { message, debugCode } = explainError(ex, { scope: 'auth', fallback: t('auth.errors.sendCodeFailed'), t })
      setErr({ message, debug: debugCode })
      if (ex instanceof ApiError && typeof ex.retryAfter === 'number' && ex.retryAfter > 0) {
        setResendIn(Math.ceil(ex.retryAfter))
      }
    } finally {
      setSending(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !validPhone || !validCode) return
    setErr(null)
    setLoading(true)
    try {
      if (mode === 'register') await registerWithPhone(normalizedPhone, code.trim(), name.trim() || undefined)
      else await loginWithPhone(normalizedPhone, code.trim())
      onDone()
    } catch (ex) {
      const fallback = mode === 'register' ? t('auth.errors.registerFailed') : t('auth.errors.loginFailed')
      const { message, debugCode } = explainError(ex, { scope: 'auth', fallback, t })
      setErr({ message, debug: debugCode })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && (
        <div
          ref={errorRef}
          role="alert"
          aria-live="polite"
          tabIndex={-1}
          id="phone-error"
          className="rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 motion-reduce:transition-none"
        >
          <p className="text-sm text-enterprise-danger">{err.message}</p>
          {err.debug && (
            <details className="mt-2">
              <summary className="cursor-pointer font-mono text-xs text-enterprise-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 rounded-full">{t('common.details')}</summary>
              <p className="mt-1 font-mono text-xs text-enterprise-danger break-all">{err.debug}</p>
            </details>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="phone">
          {t('auth.phone')}
          {t('auth.phoneSub') !== t('auth.phone') ? (
            <span className="font-normal text-enterprise-muted"> · {t('auth.phoneSub')}</span>
          ) : null}
        </Label>
        <div className="flex gap-2">
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); if (sent) setSent(null) }}
            required
            autoComplete="tel"
            placeholder={t('auth.phonePlaceholder') as string}
            autoFocus
            aria-invalid={!!err}
            aria-describedby={err ? 'phone-error' : undefined}
            className="placeholder:text-enterprise-subtle focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={sendCode}
            disabled={!validPhone || sending || resendIn > 0}
            className="shrink-0 whitespace-nowrap !rounded-control motion-reduce:transition-none"
          >
            {sending
              ? t('auth.sendingCode')
              : resendIn > 0
                ? t('auth.codeResendIn', { s: resendIn })
                : t('auth.sendCode')}
          </Button>
        </div>
        {sent && (
          <p className="text-xs leading-relaxed text-enterprise-muted">
            {t('auth.codeSentTo', { phone: sent.phone })}
            {sent.devCode ? ` — ${t('auth.mockCodeHint', { code: sent.devCode })}` : ''}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="sms-code">{t('auth.code')}</Label>
        <Input
          ref={codeRef}
          id="sms-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          minLength={4}
          maxLength={8}
          pattern="\d{4,8}"
          placeholder={t('auth.codePlaceholder') as string}
          aria-invalid={!!err}
          aria-describedby={err ? 'phone-error' : undefined}
          className="font-mono tabular-nums focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
          onInvalid={(e) => {
            const el = e.target as HTMLInputElement
            if (el.validity.valueMissing || el.validity.patternMismatch) el.setCustomValidity(t('auth.errors.invalidCode'))
            else el.setCustomValidity('')
          }}
          onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
        />
      </div>

      {mode === 'register' && (
        <div className="space-y-2">
          <Label htmlFor="phone-name">
            {t('auth.name')}
            {t('auth.nameSub') !== t('auth.name') ? (
              <span className="font-normal text-enterprise-muted"> · {t('auth.nameSub')}</span>
            ) : null}
          </Label>
          <Input
            id="phone-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="nickname"
            placeholder={t('auth.namePlaceholder')}
            className="focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
          />
        </div>
      )}

      <Button
        type="submit"
        className="w-full !rounded-control motion-reduce:transition-none"
        loading={loading}
        disabled={!validPhone || !validCode}
      >
        {mode === 'register' ? t('auth.register') : t('auth.login')}
      </Button>
    </form>
  )
}
