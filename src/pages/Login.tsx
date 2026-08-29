import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { X } from 'lucide-react'
import { Input, Label } from '@/components/ui/input'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { humanizeAuthError } from '@/lib/authErrors'

// 中英混排规则：UI 文案以中文为主，技术标识符（Email / Password / OpenAPI / sk-* / deployment.name 等）保留英文不翻译。
export function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const location = useLocation() as { state?: { email?: string } }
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

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      await login(email, password)
      nav('/')
    } catch (ex) {
      const { message, debugCode } = humanizeAuthError(ex, 'Login failed')
      setErr({ message, debug: debugCode })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-blueprint p-4">
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="bg-surface-blueprint p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-clay font-mono text-xs font-bold tracking-widest text-white">
                IA
              </div>
              <h1 className="font-serif text-h3 leading-tight tracking-[-0.02em] text-ink text-balance">
                登录 <span className="font-sans text-sm font-normal text-ink-muted">· Sign in</span>
              </h1>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {isDemo ? (
                <div className="rounded-none border border-dashed border-line-strong bg-surface-sunken px-3 py-2 font-mono text-xs tabular-nums text-ink-muted motion-reduce:transition-none">
                  demo <span aria-hidden="true">·</span> test@example.com / Test1234! <span aria-hidden="true">·</span> only in dev/demo
                </div>
              ) : null}
              {err && (
                <div
                  ref={errorRef}
                  role="alert"
                  aria-live="polite"
                  tabIndex={-1}
                  id="login-error"
                  className="rounded-row border border-destructive/20 bg-destructive/5 p-3 motion-reduce:transition-none"
                >
                  <p className="text-sm text-destructive">{err.message}</p>
                  {err.debug && (
                    <details className="mt-2">
                      <summary className="cursor-pointer font-mono text-xs text-destructive/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 rounded-control">Details</summary>
                      <p className="mt-1 font-mono text-xs text-destructive/80 break-all">{err.debug}</p>
                    </details>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">
                  邮箱 <span className="font-normal text-ink-muted">· Email</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  autoFocus
                  aria-invalid={!!err}
                  aria-describedby={err ? 'login-error' : undefined}
                  className="focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">
                  密码 <span className="font-normal text-ink-muted">· Password</span>
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="pr-10 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint"
                    aria-invalid={!!err}
                    aria-describedby={err ? 'login-error' : undefined}
                    onKeyUp={(e) => setCapsOn((e as React.KeyboardEvent<HTMLInputElement>).getModifierState('CapsLock'))}
                    onKeyDown={(e) => setCapsOn((e as React.KeyboardEvent<HTMLInputElement>).getModifierState('CapsLock'))}
                  />
                  <button
                    type="button"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    aria-pressed={showPw}
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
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
                  <p className="flex items-center gap-1.5 text-xs text-ink-muted motion-reduce:transition-none">
                    <span className="inline-flex items-center rounded-none border border-line bg-surface-sunken px-1.5 py-0.5 font-mono text-[12px] leading-none tracking-wide">
                      CAPS
                    </span>
                    大写锁定已开启 <span aria-hidden="true">·</span> Caps Lock is on
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? (
                  <>
                    <span
                      className="mr-2 inline-block h-3 w-3 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-white/30 border-t-white"
                      aria-hidden
                    />
                    登录中…
                  </>
                ) : (
                  '登录'
                )}
              </Button>
            </form>

            <div className="mt-6 space-y-3 text-center">
              <p className="text-sm text-ink-muted">
                还没有账户？{' '}
                <Link
                  to="/register"
                  className="underline decoration-line-strong underline-offset-4 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint rounded-control motion-reduce:transition-none"
                >
                  创建账户 <span aria-hidden="true">·</span> Create account
                </Link>
              </p>
              <p className="text-xs text-ink-muted">
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  className="underline decoration-line-strong underline-offset-4 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint rounded-control motion-reduce:transition-none"
                >
                  忘记密码？
                </button>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>需要帮助？联系组织管理员</span>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>

      {showForgot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4 motion-reduce:transition-none"
          onClick={() => setShowForgot(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title-login"
            className="relative w-full max-w-sm rounded-none border border-blueprint bg-surface-blueprint p-6 shadow-none motion-safe:transition-colors motion-reduce:transition-none"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              type="button"
              onClick={() => setShowForgot(false)}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <h2 id="forgot-title-login" className="font-serif text-sm font-bold tracking-[-0.01em] text-ink">
              忘记密码？ <span className="font-sans font-normal text-ink-muted">· Forgot password?</span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              暂不支持自助重置 — 请联系组织管理员重置密码。
            </p>
            <p className="mt-1 font-mono text-xs leading-relaxed text-ink-muted">
              No self-serve reset — contact your org owner to reset your password.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
