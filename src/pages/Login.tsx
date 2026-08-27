import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ApiError } from '@/lib/api'

export function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('test@example.com')
  const [password, setPassword] = useState('Test1234!')
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null); setLoading(true)
    try {
      await login(email, password)
      nav('/')
    } catch (ex) {
      const msg = ex instanceof ApiError ? `${ex.code}: ${ex.message}` : ex instanceof Error ? ex.message : 'Login failed'
      setErr(msg)
    } finally { setLoading(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Control plane uses HttpOnly cookie — <code>credentials:include</code> via Vite proxy. No token to store.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</Button>
            <div className="text-center text-sm text-zinc-600">
              No account? <Link to="/register" className="underline">Register</Link>
              <span className="mx-2">·</span>
              Staging: <code>test@example.com / Test1234!</code>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
