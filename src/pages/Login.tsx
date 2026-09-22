import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { X } from 'lucide-react'
import { Input, Label } from '@/components/ui/input'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { humanizeAuthError } from '@/lib/authErrors'

// 暂时仅手机登录（防滥用），邮箱路径保留休眠——打开此开关即可恢复邮箱/密码表单。
const ENABLE_EMAIL_LOGIN = false

export function Login() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const nav = useNavigate()
  const location = useLocation() as { state?: { email?: string; from?: string } }
  const isDemo = (import.meta.env.VITE_DEMO as string | undefined) === 'true' || import.meta.env.DEV
  const [email, setEmail] = useState((location.state?.email as string) || (isDemo ? 'test@example.com' : ''))
  const [password, setPassword] = useState(isDemo ? 'Test1234!' : '')
  const [err, setErr] = useState<{ message: string; debug?: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [capsOn, setCapsOn] = useState(false)
  const [showForgot, setShowForgot] = useState(false)
  const errorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (err) errorRef.current?.focus()
  }, [err])

  useEffect(() => {
    if (!showForgot) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setShowForgot(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showForgot])

  function navigateAfterAuth() {
    // 未认证被 Protected 送来时带 state.from — 登录后跳回原上下文
    const candidate = (location.state as { from?: string } | null)?.from || ''
    const target = candidate.startsWith('/') && !candidate.startsWith('//') && !candidate.includes('\\') ? candidate : '/dashboard'
    nav(target, { replace: true })
  }

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      await login(email, password)
      navigateAfterAuth()
    } catch (ex) {
      const { message, debugCode } = humanizeAuthError(ex, t('auth.errors.loginFailed'), t)
      setErr({ message, debug: debugCode })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none bg-enterprise-indigo font-mono text-xs font-bold tracking-widest text-white">
                TG
              </div>
              <h1 className="font-mono text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {t('auth.loginTitle')}
              </h1>
            </div>

            {/* 手机验证码登录（主路径） */}
            <PhoneAuthForm mode="login" onDone={navigateAfterAuth} />

            {ENABLE_EMAIL_LOGIN && (
              <form onSubmit={submitEmail} className="mt-6 space-y-4 border-t border-enterprise-border pt-6">
                {isDemo ? (
                  <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-3 py-2 font-mono text-xs tabular-nums text-enterprise-muted motion-reduce:transition-none">
                    {t('auth.demoAccounts')}
                  </div>
                ) : null}
                {err && (
                  <div
                    ref={errorRef}
                    role="alert"
                    aria-live="polite"
                    tabIndex={-1}
                    id="login-error"
                    className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 motion-reduce:transition-none"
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
                  <Label htmlFor="email">
                    {t('auth.email')}
                    {t('auth.emailSub') !== t('auth.email') ? (
                      <span className="font-normal text-enterprise-muted"> · {t('auth.emailSub')}</span>
                    ) : null}
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder', { defaultValue: 'you@example.com' }) as string}
                    aria-invalid={!!err}
                    aria-describedby={err ? 'login-error' : undefined}
                    className="focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                    onInvalid={(e) => {
                      const el = e.target as HTMLInputElement
                      if (el.validity.valueMissing || el.validity.typeMismatch) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                      else el.setCustomValidity('')
                    }}
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">
                    {t('auth.password')}
                    {t('auth.passwordSub') !== t('auth.password') ? (
                      <span className="font-normal text-enterprise-muted"> · {t('auth.passwordSub')}</span>
                    ) : null}
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="pr-10 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                      aria-invalid={!!err}
                      aria-describedby={err ? 'login-error' : undefined}
                      onKeyUp={(e) => setCapsOn((e as React.KeyboardEvent<HTMLInputElement>).getModifierState('CapsLock'))}
                      onKeyDown={(e) => setCapsOn((e as React.KeyboardEvent<HTMLInputElement>).getModifierState('CapsLock'))}
                      onInvalid={(e) => {
                        const el = e.target as HTMLInputElement
                        if (el.validity.valueMissing) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                        else el.setCustomValidity('')
                      }}
                      onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                    />
                    <button
                      type="button"
                      aria-label={showPw ? t('auth.hidePassword') : t('auth.showPassword')}
                      aria-pressed={showPw}
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-none p-1.5 text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
                    >
                      {showPw ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.59 9.59 0 0 0 5.39-1.61" />
                          <line x1="2" x2="22" y1="2" y2="22" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  {capsOn && (
                    <p className="flex items-center gap-1.5 text-xs text-enterprise-muted motion-reduce:transition-none">
                      <span className="inline-flex items-center rounded-none border border-enterprise-border bg-enterprise-raised px-1.5 py-0.5 font-mono text-[12px] leading-none tracking-wide">
                        CAPS
                      </span>
                      {t('auth.capsLockOn')}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full rounded-full motion-reduce:transition-none"
                  disabled={loading}
                  aria-busy={loading}
                >
                  {loading ? (
                    <>
                      <span
                        className="mr-2 inline-block h-3 w-3 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-white/30 border-t-white"
                        aria-hidden
                      />
                      {t('auth.loggingIn')}
                    </>
                  ) : (
                    t('auth.login')
                  )}
                </Button>
              </form>
            )}

            <div className="mt-6 space-y-3 text-center">
              <p className="text-sm text-enterprise-muted">
                {t('auth.noAccount')}{' '}
                <Link
                  to="/register"
                  className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                >
                  {t('auth.goRegister')}
                </Link>
              </p>
              <p className="text-xs text-enterprise-muted">
                {ENABLE_EMAIL_LOGIN && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowForgot(true)}
                      className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                  </>
                )}
                <span>{t('auth.needHelp')}</span>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>

      {showForgot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000]/30 p-4 motion-reduce:transition-none"
          onClick={() => setShowForgot(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title-login"
            className="relative w-full max-w-sm rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-none motion-safe:transition-colors motion-reduce:transition-none"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              type="button"
              onClick={() => setShowForgot(false)}
              aria-label={t('common.dismiss')}
              className="absolute right-3 top-3 rounded-none p-1.5 text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <h2 id="forgot-title-login" className="font-mono text-sm font-bold tracking-[-0.01em] text-enterprise-text">
              {t('auth.forgotPassword')}
              {t('auth.forgotPasswordSub') !== t('auth.forgotPassword') ? (
                <span className="font-sans font-normal text-enterprise-muted"> · {t('auth.forgotPasswordSub')}</span>
              ) : null}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-enterprise-muted">
              {t('auth.forgotHint')}
            </p>
          </div>
        </div>
      )}
    </AuthSplitLayout>
  )
}
