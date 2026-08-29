import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { X } from 'lucide-react'
import { Input, Label } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { humanizeAuthError } from '@/lib/authErrors'

// 中英混排规则：UI 文案以中文为主，技术标识符（Email / Password / deployment / sk-* 等）保留英文不翻译。
export function Register() {
  const { register } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<{ message: string; debug?: string; field?: 'email' | 'password' } | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [capsOn, setCapsOn] = useState(false)
  const [showForgot, setShowForgot] = useState(false)
  const errorRef = useRef<HTMLDivElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!err) return
    if (err.field === 'email') {
      emailRef.current?.focus()
    } else {
      errorRef.current?.focus()
    }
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
      const trimmedEmail = email.trim()
      await register(trimmedEmail, password, name || undefined)
      nav('/')
    } catch (ex) {
      const { message, debugCode, field } = humanizeAuthError(ex, 'Register failed')
      setErr({ message, debug: debugCode, field })
    } finally {
      setLoading(false)
    }
  }

  function handleCaps(e: React.KeyboardEvent<HTMLInputElement>) {
    setCapsOn(e.getModifierState('CapsLock'))
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-xs font-bold tracking-widest text-white">
            IA
          </div>
          <h1 className="font-serif text-h3 leading-tight tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            创建账户 <span className="font-sans text-sm font-normal text-ink-muted">· Create account</span>
          </h1>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {err && !err.field && (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              aria-live="polite"
              id="form-error"
              className="rounded-xl border border-red-200 bg-red-50 p-3"
            >
              <p className="text-sm text-red-700">{err.message}</p>
              {err.debug && (
                <details className="mt-2">
                  <summary className="cursor-pointer font-mono text-xs text-red-600/80">Details</summary>
                  <p className="mt-1 font-mono text-xs break-all text-red-600/80">{err.debug}</p>
                </details>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">
              邮箱 <span className="font-normal text-ink-muted">· Email</span>
            </Label>
            <Input
              ref={emailRef}
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              aria-invalid={err?.field === 'email'}
              aria-describedby={err?.field === 'email' ? 'email-error' : err ? 'form-error' : undefined}
            />
            {err?.field === 'email' && (
              <p id="email-error" className="mt-1.5 text-xs leading-relaxed text-red-700">
                该邮箱已被注册。<span aria-hidden="true"> </span>
                An account with that email already exists.{' '}
                <Link
                  to="/login"
                  state={{ email: email.trim() }}
                  className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
                >
                  去登录 <span aria-hidden="true">·</span> Sign in
                </Link>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">
              姓名 <span className="font-normal text-ink-muted">· Name</span>
            </Label>
            <Input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="可选 · Optional"
            />
            <p className="text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">工作区显示名。 Display name for your workspace.</p>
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
                onKeyDown={handleCaps}
                onKeyUp={handleCaps}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="设置密码 · Choose a password"
                className="pr-10"
                aria-invalid={!!err && !err.field ? true : undefined}
                aria-describedby={err && !err.field ? 'form-error' : undefined}
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                aria-pressed={showPw}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
              >
                {showPw ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.59 9.59 0 0 0 5.39-1.61" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {capsOn && (
              <p className="flex items-center gap-1.5 text-xs text-[oklch(0.50_0.02_55)]">
                <span className="inline-flex items-center rounded border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-1.5 py-0.5 font-mono text-[10px] leading-none tracking-wide">
                  CAPS
                </span>
                大写锁定已开启 <span aria-hidden="true">·</span> Caps Lock is on
              </p>
            )}
            <p className="text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
              至少 8 位。不设复杂度限制 — 建议使用生成式密码。 8+ characters. No complexity rules — use a generated password.
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={loading} aria-busy={loading}>
            {loading ? (
              <>
                <span
                  className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white"
                  aria-hidden
                />
                创建中…
              </>
            ) : (
              '创建账户'
            )}
          </Button>
        </form>

        <div className="mt-6 space-y-3 text-center">
          <p className="text-sm text-[oklch(0.50_0.02_55)]">
            已有账户？{' '}
            <Link
              to="/login"
              className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
            >
              去登录 <span aria-hidden="true">·</span> Sign in
            </Link>
          </p>
          <p className="text-xs text-[oklch(0.50_0.02_55)]">
            <button
              type="button"
              onClick={() => setShowForgot(true)}
              className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] rounded"
            >
              忘记密码？
            </button>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>需要帮助？联系组织管理员</span>
          </p>
        </div>
      </Card>

      {showForgot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setShowForgot(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title"
            className="relative w-full max-w-sm rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              type="button"
              onClick={() => setShowForgot(false)}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <h2 id="forgot-title" className="font-serif text-sm font-bold tracking-[-0.01em] text-[oklch(0.21_0.015_55)]">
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
