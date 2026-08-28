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
  { to: '/dashboard', label: '总览', sub: 'Dashboard' },
  { to: '/models', label: '模型', sub: 'Models' },
  { to: '/deployments', label: '部署', sub: 'Deployments' },
  { to: '/playground', label: '演练场', sub: 'Playground' },
  { to: '/datasets', label: '数据集', sub: 'Datasets' },
  { to: '/training', label: '训练', sub: 'Training' },
  { to: '/quantization', label: '量化', sub: 'Quantization' },
  { to: '/gpu', label: '算力市场', sub: 'GPU Catalog' },
  { to: '/keys', label: '密钥', sub: 'API Keys' },
  { to: '/billing', label: '账单', sub: 'Billing' },
  { to: '/observability', label: '观测', sub: 'Observability' },
]

export function Layout() {
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    void refresh()
  }, [refresh])

  const active = orgs.find((o) => o.id === activeOrgId)

  return (
    <div className="min-h-screen bg-[oklch(1_0_0)] text-[oklch(0.21_0.015_55)]">
      {/* header — sticky z-40 border-b bg-white/90 backdrop-blur per DESIGN.md 5 Navigation */}
      <header className="sticky top-0 z-40 border-b border-[oklch(0.92_0.01_75)] bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-xs font-bold tracking-widest text-white">
              IA
            </span>
            <div className="leading-none">
              <div className="font-serif text-[14.5px] font-bold tracking-tight">InferenceAndTrain</div>
              <div className="font-mono text-[10px] tracking-wide text-[oklch(0.50_0.02_55)]">
                模型有血缘 · 档案可溯
              </div>
            </div>
            <Badge
              variant="outline"
              className="ml-2 hidden rounded-full border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2 py-0 font-mono text-[10px] tracking-wide text-[oklch(0.50_0.02_55)] sm:inline-flex"
            >
              02 纸张 · 已定版
            </Badge>
            <span className="ml-2 hidden sm:inline-flex">
              <HealthProbe />
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-9 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-sm hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] focus:border-[oklch(0.58_0.14_35)]"
              aria-label="选择组织"
            >
              <option value="" disabled>
                {orgs.length ? '选择组织…' : '暂无组织'}
              </option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.id.slice(0, 8)})
                </option>
              ))}
            </select>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newOrg.trim()) return
                setCreating(true)
                try {
                  await createOrg(newOrg.trim())
                  setNewOrg('')
                } finally {
                  setCreating(false)
                }
              }}
              className="hidden items-center gap-1 md:flex"
            >
              <Input
                placeholder="新建组织"
                value={newOrg}
                onChange={(e) => setNewOrg(e.target.value)}
                className="h-9 w-32 rounded-xl border-[oklch(0.92_0.01_75)] bg-white font-mono text-sm hover:bg-[oklch(0.98_0.012_75)] focus-visible:ring-[oklch(0.58_0.14_35)] focus-visible:border-[oklch(0.58_0.14_35)]"
                aria-label="新建组织名"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newOrg.trim() || creating}
                className="rounded-xl bg-[oklch(0.21_0.015_55)] text-white hover:bg-[oklch(0.16_0.015_55)]"
              >
                创建
              </Button>
            </form>
            <div className="hidden text-sm text-[oklch(0.50_0.02_55)] sm:block">{user?.email}</div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="rounded-xl text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]"
            >
              退出
            </Button>
          </div>
        </div>
        {active && (
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 pb-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2.5 py-1 font-mono text-[11px] text-[oklch(0.50_0.02_55)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)]" /> 当前组织
            </span>
            <span className="font-mono text-[oklch(0.50_0.02_55)]">{active.name}</span>
            <span className="font-mono text-[11px] text-[oklch(0.85_0.01_75)]">·</span>
            <span className="font-mono text-[11px] text-[oklch(0.50_0.02_55)]">{active.id}</span>
            <span className="ml-2 hidden text-[11px] text-[oklch(0.50_0.02_55)] sm:inline">
              — 所有请求追加{' '}
              <code className="rounded bg-[oklch(0.98_0.012_75)] px-1 py-0.5 font-mono text-[oklch(0.21_0.015_55)]">
                ?orgId=
              </code>
              （跨组织 404 而非 403）
            </span>
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-8 px-4 py-6">
        {/* rail — desktop lg:block rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-2 shadow-[0_4px_16px_oklch(0_0_0/0.04)] */}
        <aside className="hidden w-[220px] shrink-0 lg:block">
          <nav className="sticky top-[76px]">
            <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-2 shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
              <div className="px-3 pb-2 pt-1">
                <div className="font-mono text-[10px] font-bold tracking-[0.14em] text-[oklch(0.50_0.02_55)]">
                  导航
                </div>
              </div>
              <div className="space-y-1">
                {nav.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors',
                        isActive
                          ? 'bg-[oklch(0.58_0.14_35)] text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]'
                          : 'text-[oklch(0.42_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]',
                      )
                    }
                  >
                    <span className="font-medium tracking-tight">{n.label}</span>
                    <span className="font-mono text-[10px] tracking-wide opacity-60">{n.sub}</span>
                  </NavLink>
                ))}
              </div>
              <div className="mx-2 my-3 h-px bg-[oklch(0.92_0.01_75)]" />
              <div className="rounded-xl bg-[oklch(0.98_0.012_75)] p-3">
                <div className="font-mono text-[10px] font-bold tracking-wide text-[oklch(0.50_0.02_55)]">
                  血缘卡片预告
                </div>
                <div className="mt-2 rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-2.5">
                  <div className="font-mono text-[11px] font-bold">blobs/9f3a…c1e7</div>
                  <div className="mt-1 h-1 rounded-full bg-[oklch(0.62_0.07_145)]" />
                  <div className="mt-1 font-mono text-[10px] text-[oklch(0.50_0.02_55)]">llama · 70B · 可用</div>
                </div>
                <div className="mt-2 font-mono text-[10px] leading-4 text-[oklch(0.50_0.02_55)]">
                  模型 → <span className="font-semibold text-[oklch(0.21_0.015_55)]">检测 5 级回退</span> → 估算 →
                  部署
                </div>
              </div>
              <div className="pt-3 text-xs text-[oklch(0.50_0.02_55)]">
                <div>
                  API:{' '}
                  <code className="font-mono text-[oklch(0.21_0.015_55)]">
                    {(import.meta.env.VITE_API_BASE as string | undefined) || '同源 :5173→:3000'}
                  </code>
                </div>
                <div className="mt-1 flex gap-2 font-mono">
                  <a
                    href="/ready"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-2 hover:decoration-[oklch(0.58_0.14_35)]"
                  >
                    /ready
                  </a>
                  <span>·</span>
                  <a
                    href="/health"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-2 hover:decoration-[oklch(0.58_0.14_35)]"
                  >
                    /health
                  </a>
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-2xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3">
              <div className="font-serif text-xs font-bold">纸张已定版</div>
              <div className="mt-1 text-xs leading-5 text-[oklch(0.50_0.02_55)]">
                纯白 · 格线 · 衬线 + 等宽。黏土主色，鼠尾绿点缀。所有状态卡片皆为血缘档案。
              </div>
            </div>
          </nav>
        </aside>

        {/* main — max-w-[1440px] gap-8 px-4 py-6, featured strip rounded-[24px] border bg-white p-5 sm:p-6 shadow-[0_8px_24px_oklch(0_0_0/0.04)] */}
        <main className="min-w-0 flex-1 pb-16 lg:pb-0">
          <div className="rounded-[24px] border border-[oklch(0.92_0.01_75)] bg-white p-5 shadow-[0_8px_24px_oklch(0_0_0/0.04)] sm:p-6">
            <Outlet />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px] text-[oklch(0.50_0.02_55)]">
            <span className="rounded-full border border-[oklch(0.92_0.01_75)] bg-white px-2.5 py-1">
              组织隔离 · <span className="font-bold text-[oklch(0.21_0.015_55)]">?orgId=</span>
            </span>
            <span className="rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2.5 py-1">
              14 架构 · 9 部署状态 · 10 训练状态
            </span>
            <span className="rounded-full bg-[oklch(0.58_0.14_35)] px-2.5 py-1 font-bold text-white">
              纸张 · 已定版
            </span>
          </div>
        </main>
      </div>

      {/* bottom bar — fixed bottom-0 border-t bg-white p-2 lg:hidden, items rounded-xl px-3 py-2.5 text-xs font-medium */}
      <nav className="fixed bottom-0 left-0 right-0 flex gap-1 overflow-x-auto border-t border-[oklch(0.92_0.01_75)] bg-white p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden">
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              cn(
                'whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-medium transition-colors',
                isActive
                  ? 'bg-[oklch(0.58_0.14_35)] text-white'
                  : 'border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)]',
              )
            }
          >
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
