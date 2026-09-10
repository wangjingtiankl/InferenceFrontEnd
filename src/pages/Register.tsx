import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { humanizeAuthError } from '@/lib/authErrors'

// 暂时仅手机注册（防滥用），邮箱/密码注册路径保留休眠——打开此开关即可恢复。
const ENABLE_EMAIL_REGISTER = false

export function Register() {
  const { t } = useTranslation()
  const { register } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<{ message: string; debug?: string; field?: 'email' | 'password' | 'phone' } | null>(null)
  const [loading, setLoading] = useState(false)

  // 支持 ?return=/path 跳回来源页（与 Protected state.from 同语义），默认进控制台
  function navigateAfterRegister() {
    const returnTo = new URLSearchParams(location.search).get('return')
    nav(returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/dashboard', { replace: true })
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
      const { message, debugCode, field } = humanizeAuthError(ex, t('auth.errors.registerFailed'), t)
      setErr({ message, debug: debugCode, field })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#000] p-4">
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] border border-[#222225] rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none bg-[#6366F1] font-mono text-xs font-bold tracking-widest text-[#FAFAFA]">
                IA
              </div>
              <h1 className="font-mono text-h3 leading-tight tracking-[-0.02em] text-[#FAFAFA] text-balance">
                {t('auth.registerTitle')}
              </h1>
            </div>

            {/* 手机验证码注册（主路径，昵称可选） */}
            <PhoneAuthForm mode="register" onDone={navigateAfterRegister} />

            {ENABLE_EMAIL_REGISTER && (
              <form onSubmit={submitEmail} className="mt-6 space-y-4 border-t border-[#222225] pt-6">
                {err && !err.field && (
                  <div
                    role="alert"
                    aria-live="polite"
                    id="form-error"
                    className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 motion-reduce:transition-none"
                  >
                    <p className="text-sm text-[#ef4444]">{err.message}</p>
                    {err.debug && (
                      <details className="mt-2">
                        <summary className="cursor-pointer font-mono text-xs text-[#ef4444]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 rounded-full">{t('common.details')}</summary>
                        <p className="mt-1 font-mono text-xs break-all text-[#ef4444]/80">{err.debug}</p>
                      </details>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">
                    {t('auth.email')}
                    {t('auth.emailSub') !== t('auth.email') ? (
                      <span className="font-normal text-[#A1A1AA]"> · {t('auth.emailSub')}</span>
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
                    className="focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000]"
                    onInvalid={(e) => {
                      const el = e.target as HTMLInputElement
                      if (el.validity.valueMissing || el.validity.typeMismatch) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                      else el.setCustomValidity('')
                    }}
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                  />
                  {err?.field === 'email' && (
                    <p id="email-error" className="mt-1.5 text-xs leading-relaxed text-[#ef4444]">
                      {t('auth.emailRegistered')}{' '}
                      <Link
                        to="/login"
                        state={{ email: email.trim() }}
                        className="underline decoration-[#3f3f46] underline-offset-4 hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000] rounded-full motion-reduce:transition-none"
                      >
                        {t('auth.goLogin')}
                      </Link>
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">
                    {t('auth.name')}
                    {t('auth.nameSub') !== t('auth.name') ? (
                      <span className="font-normal text-[#A1A1AA]"> · {t('auth.nameSub')}</span>
                    ) : null}
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder={t('auth.namePlaceholder')}
                    className="focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000]"
                  />
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">{t('auth.nameHint')}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">
                    {t('auth.password')}
                    {t('auth.passwordSub') !== t('auth.password') ? (
                      <span className="font-normal text-[#A1A1AA]"> · {t('auth.passwordSub')}</span>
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
                    className="focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000]"
                    onInvalid={(e) => {
                      const el = e.target as HTMLInputElement
                      if (el.validity.valueMissing) el.setCustomValidity(t('auth.errors.checkEmailPassword'))
                      else if (el.validity.tooShort) el.setCustomValidity(t('auth.errors.checkDetails'))
                      else el.setCustomValidity('')
                    }}
                    onInput={(e) => (e.target as HTMLInputElement).setCustomValidity('')}
                  />
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">
                    {t('auth.passwordHint')}
                  </p>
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
                      {t('auth.creating')}
                    </>
                  ) : (
                    t('auth.register')
                  )}
                </Button>
              </form>
            )}

            <div className="mt-6 space-y-3 text-center">
              <p className="text-sm text-[#A1A1AA]">
                {t('auth.hasAccount')}{' '}
                <Link
                  to="/login"
                  className="underline decoration-[#3f3f46] underline-offset-4 hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000] rounded-full motion-reduce:transition-none"
                >
                  {t('auth.goLogin')}
                </Link>
              </p>
              <p className="text-xs text-[#A1A1AA]">
                <span>{t('auth.needHelp')}</span>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    </div>
  )
}
