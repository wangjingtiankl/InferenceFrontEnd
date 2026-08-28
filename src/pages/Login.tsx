import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'

export function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const isDemo = (import.meta.env.VITE_DEMO as string | undefined) === 'true' || import.meta.env.DEV
  const [email, setEmail] = useState(isDemo ? 'test@example.com' : '')
  const [password, setPassword] = useState(isDemo ? 'Test1234!' : '')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      await login(email, password)
      nav('/')
    } catch (ex) {
      const msg =
        ex instanceof ApiError
          ? `${ex.code}: ${ex.message}`
          : ex instanceof Error
            ? ex.message
            : 'Login failed'
      setErr(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-xs font-bold tracking-widest text-white">
            IA
          </div>
          <h1 className="font-serif text-lg font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            Sign in
          </h1>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {err && (
            <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>
          )}
          {isDemo ? <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">demo · test@example.com / Test1234! · only in dev/demo</div> : null}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="border-zinc-200 focus-visible:border-[oklch(0.58_0.14_35)] focus-visible:ring-[oklch(0.58_0.14_35)]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="border-zinc-200 focus-visible:border-[oklch(0.58_0.14_35)] focus-visible:ring-[oklch(0.58_0.14_35)]"
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[oklch(0.50_0.02_55)]">
          No account?{' '}
          <Link
            to="/register"
            className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
          >
            Create account
          </Link>
        </p>
      </Card>
    </div>
  )
}
