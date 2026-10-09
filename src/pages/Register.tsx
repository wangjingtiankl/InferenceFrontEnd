import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { PublicLink } from '@/components/PublicLink'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { Logo } from '@/components/Logo'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { explainError } from '@/lib/error-taxonomy'
import { captureReferralCode, ensureAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED } from '@/lib/constants'

// 暂时仅手机注册（防滥用），邮箱/密码注册路径保留休眠——打开此开关即可恢复。
const ENABLE_EMAIL_REGISTER = false

export function Register() {
  const { t } = useTranslation()
  const { register } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<{ message: string; debug?: string; field?: 'email' | 'password' | 'phone' } | null>(null)
  const [loading, setLoading] = useState(false)

  // 直接进 /register（没走落地页 CTA）也要完成归因：没有已记录的入口就按 wire
  // 默认值 unknown 记一条；邀请链接直达 /register?ref= 的码也在此收下，新组织
  // 落成后由 ReferralBind 绑定一次（ADR-0042）。注册关闭时不记 —— 没有转化可言。
  useEffect(() => {
    if (AUTH_CLOSED) return
    ensureAcquisitionEntry()
    captureReferralCode(window.location.search)
  }, [])

  // 注册成功后默认进控制台
  function navigateAfterRegister() {
    nav('/dashboard', { replace: true })
  }

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      const trimmedEmail = email.trim()
      await register(trimmedEmail, password, name || undefined)
      navigateAfterRegister()
    } catch (ex) {
      const { message, debugCode, field } = explainError(ex, { scope: 'auth', fallback: t('auth.errors.registerFailed'), t })
      setErr({ message, debug: debugCode, field })
    } finally {
      setLoading(false)
    }
  }

  // 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）— 只渲染维护提示，不挂表单。
  if (AUTH_CLOSED) return <AuthClosedNotice />

  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <Logo className="h-8 w-auto shrink-0 text-enterprise-text" />
              <h1 className="text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {t('auth.registerTitle')}
              </h1>
            </div>

            {/* 手机验证码注册（主路径，昵称可选） */}
            <PhoneAuthForm mode="register" onDone={navigateAfterRegister} />

            {ENABLE_EMAIL_REGISTER && (
              <form onSubmit={submitEmail} className="mt-6 space-y-4 border-t border-enterprise-border pt-6">
                {err && !err.field && (
                  <div
                    role="alert"
                    aria-live="polite"
                    id="form-error"
                    className="rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 motion-reduce:transition-none"
                  >
                    <p className="text-sm text-enterprise-danger">{err.message}</p>
                    {err.debug && (
                      <details className="mt-2">
                        <summary className="cursor-pointer font-mono text-xs text-enterprise-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 rounded-full">{t('common.details')}</summary>
                        <p className="mt-1 font-mono text-xs break-all text-enterprise-danger">{err.debug}</p>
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
                    aria-invalid={err?.field === 'email'}
                    aria-describedby={err?.field === 'email' ? 'email-error' : err ? 'form-error' : undefined}
                    className="focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                    onInvalid={(e) => {
                      const el = e.target as HTMLInputElement
                      if (el.validity.valueMissing || el.validity.typeMismatch) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                      else el.setCustomValidity('')
                    }}
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                  />
                  {err?.field === 'email' && (
                    <p id="email-error" className="mt-1.5 text-xs leading-relaxed text-enterprise-danger">
                      {t('auth.emailRegistered')}{' '}
                      <PublicLink
                        to="/login"
                        state={{ email: email.trim() }}
                        className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                      >
                        {t('auth.goLogin')}
                      </PublicLink>
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">
                    {t('auth.name')}
                    {t('auth.nameSub') !== t('auth.name') ? (
                      <span className="font-normal text-enterprise-muted"> · {t('auth.nameSub')}</span>
                    ) : null}
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder={t('auth.namePlaceholder')}
                    className="focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                  />
                  <p className="text-xs leading-relaxed text-enterprise-muted">{t('auth.nameHint')}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">
                    {t('auth.password')}
                    {t('auth.passwordSub') !== t('auth.password') ? (
                      <span className="font-normal text-enterprise-muted"> · {t('auth.passwordSub')}</span>
                    ) : null}
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder={t('auth.passwordPlaceholder')}
                    className="focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                    onInvalid={(e) => {
                      const el = e.target as HTMLInputElement
                      if (el.validity.valueMissing) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                      else if (el.validity.tooShort) el.setCustomValidity(t('auth.errors.checkDetails'))
                      else el.setCustomValidity('')
                    }}
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                  />
                  <p className="text-xs leading-relaxed text-enterprise-muted">
                    {t('auth.passwordHint')}
                  </p>
                </div>

                <Button
                  type="submit"
                  className="w-full rounded-full motion-reduce:transition-none"
                  loading={loading}
                >
                  {t('auth.register')}
                </Button>
              </form>
            )}

            <div className="mt-6 space-y-3 text-center">
              <p className="text-sm text-enterprise-muted">
                {t('auth.hasAccount')}{' '}
                <PublicLink
                  to="/login"
                  className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                >
                  {t('auth.goLogin')}
                </PublicLink>
              </p>
              <p className="text-xs text-enterprise-muted">
                <span>{t('auth.needHelp')}</span>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    </AuthSplitLayout>
  )
}
