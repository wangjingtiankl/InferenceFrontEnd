import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
    setErr(null); setLoading(true)
    try { await register(email, password, name || undefined); nav('/') }
    catch (ex) { setErr(ex instanceof ApiError ? `${ex.code}: ${ex.message}` : ex instanceof Error ? ex.message : 'Register failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader><CardTitle>Create account</CardTitle><CardDescription><code>POST /auth/register</code> then auto-login.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
            <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="name">Name</Label><Input id="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Optional" /></div>
            <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} /></div>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Creating…' : 'Create account'}</Button>
            <div className="text-center text-sm"><Link to="/login" className="underline">Back to login</Link></div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
