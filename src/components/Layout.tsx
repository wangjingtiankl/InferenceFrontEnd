import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { cn } from '@/lib/utils'

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/models', label: 'Models' },
  { to: '/deployments', label: 'Deployments' },
  { to: '/playground', label: 'Playground' },
  { to: '/datasets', label: 'Datasets' },
  { to: '/training', label: 'Training' },
  { to: '/quantization', label: 'Quantization' },
  { to: '/gpu', label: 'GPU Catalog' },
  { to: '/keys', label: 'API Keys' },
  { to: '/billing', label: 'Billing' },
  { to: '/observability', label: 'Observability' },
]

export function Layout() {
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  useEffect(() => { void refresh() }, [refresh])

  const active = orgs.find(o => o.id === activeOrgId)

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3">
          <div className="flex items-center gap-2 font-semibold">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-zinc-900 text-white text-xs">IA</span>
            InferenceAndTrain
            <Badge variant="outline" className="ml-2 hidden sm:inline-flex">SaasKit</Badge>
            <span className="ml-2 hidden sm:inline-flex"><HealthProbe /></span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <select
              value={activeOrgId ?? ''}
              onChange={e => switchOrg(e.target.value)}
              className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm"
            >
              <option value="" disabled>{orgs.length ? 'Select org…' : 'No orgs'}</option>
              {orgs.map(o => <option key={o.id} value={o.id}>{o.name} ({o.id.slice(0,8)})</option>)}
            </select>
            <form onSubmit={async e => {
              e.preventDefault()
              if (!newOrg.trim()) return
              setCreating(true)
              try { await createOrg(newOrg.trim()); setNewOrg('') } finally { setCreating(false) }
            }} className="hidden md:flex items-center gap-1">
              <Input placeholder="New org" value={newOrg} onChange={e => setNewOrg(e.target.value)} className="h-9 w-36" />
              <Button type="submit" size="sm" disabled={!newOrg.trim() || creating}>Create</Button>
            </form>
            <div className="hidden sm:block text-sm text-zinc-600">{user?.email}</div>
            <Button variant="ghost" size="sm" onClick={async () => { await logout(); navigate('/login') }}>Logout</Button>
          </div>
        </div>
        {active && <div className="mx-auto max-w-[1440px] px-4 pb-2 text-xs text-zinc-500">Active org: <span className="font-mono">{active.id}</span> · {active.name} — all queries append <code>?orgId=</code> (contract §3)</div>}
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6">
        <aside className="hidden w-48 shrink-0 lg:block">
          <nav className="sticky top-[68px] space-y-1">
            {nav.map(n => (
              <NavLink key={n.to} to={n.to} end={n.to==='/'}
                className={({isActive})=> cn('block rounded-md px-3 py-2 text-sm', isActive ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100')}>
                {n.label}
              </NavLink>
            ))}
            <div className="pt-4 text-xs text-zinc-500 border-t mt-4">
              <div>API: <code className="text-zinc-700">{(import.meta.env.VITE_API_BASE as string | undefined) || 'same-origin :5173→:3000'}</code></div>
              <div className="mt-1"><a href="/ready" target="_blank" className="underline">/ready</a> · <a href="/health" target="_blank" className="underline">/health</a></div>
            </div>
          </nav>
        </aside>
        <main className="min-w-0 flex-1"><Outlet /></main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 flex gap-1 overflow-x-auto border-t bg-white p-2 lg:hidden">
        {nav.map(n=> <NavLink key={n.to} to={n.to} end={n.to==='/' } className={({isActive})=> cn('whitespace-nowrap rounded px-3 py-2 text-xs', isActive?'bg-zinc-900 text-white':'bg-zinc-100')}>{n.label}</NavLink>)}
      </nav>
    </div>
  )
}
