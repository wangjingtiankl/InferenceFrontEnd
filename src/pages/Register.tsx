import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'

export function Register() {
  const { register } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      await register(email, password, name || undefined)
      nav('/')
    } catch (ex) {
      const msg =
        ex instanceof ApiError
          ? `${ex.code}: ${ex.message}`
          : ex instanceof Error
            ? ex.message
            : 'Register failed'
      setErr(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-[11px] font-bold tracking-widest text-white">
            IA
          </div>
          <h1 className="font-serif text-lg font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            Create account
          </h1>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="border-zinc-200 focus-visible:border-[oklch(0.58_0.14_35)] focus-visible:ring-[oklch(0.58_0.14_35)]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Optional"
              className="border-zinc-200 focus-visible:border-[oklch(0.58_0.14_35)] focus-visible:ring-[oklch(0.58_0.14_35)]"
            />
            <p className="text-[11px] leading-relaxed text-[oklch(0.50_0.02_55)]">Display name for your workspace.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="border-zinc-200 focus-visible:border-[oklch(0.58_0.14_35)] focus-visible:ring-[oklch(0.58_0.14_35)]"
            />
            <p className="text-[11px] leading-relaxed text-[oklch(0.50_0.02_55)]">At least 8 characters.</p>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating…' : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[oklch(0.50_0.02_55)]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}
