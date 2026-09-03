import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { shortId } from '@/lib/unwrap'
import { useTranslation } from 'react-i18next'
import { HIDDEN_NAV_ITEMS, NAV_ITEMS } from '@/lib/nav'
import { Search, Loader2, ArrowRight, Box, Rocket, GraduationCap } from '@/components/ui/icon'
import type { Model, Deployment, TrainingJob } from '@/types/api'

type CommandItem = {
  id: string
  label: string
  sub: string
  to: string
  kind: 'route' | 'model' | 'deployment' | 'training'
  keywords: string
  hint?: string
}

function matches(query: string, hay: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const h = hay.toLowerCase()
  if (h.includes(q)) return true
  // fuzzy: chars in order
  let hi = 0
  for (const ch of q) {
    const idx = h.indexOf(ch, hi)
    if (idx === -1) return false
    hi = idx + 1
  }
  return true
}

const ENTITY_LIMIT = 6
const SHORTCUT_LABEL = '⌘K / Ctrl+K'

export function CommandPalette() {
  const { t, i18n } = useTranslation()
  const tr = t as unknown as (k: string, o?: Record<string, unknown>) => string
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { activeOrgId } = useOrg()

  const enabled = open && !!activeOrgId

  const modelsQ = useQuery({
    queryKey: ['palette-models', activeOrgId],
    queryFn: () => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined, params: { limit: String(ENTITY_LIMIT * 2) } }),
    enabled,
    staleTime: 15_000,
  })

  const deploymentsQ = useQuery({
    queryKey: ['palette-deployments', activeOrgId],
    queryFn: () => apiFetch<Deployment[]>('/deployments', { orgId: activeOrgId ?? undefined, params: { limit: String(ENTITY_LIMIT * 2) } }),
    enabled,
    staleTime: 15_000,
  })

  const trainingQ = useQuery({
    queryKey: ['palette-training', activeOrgId],
    queryFn: () => apiFetch<TrainingJob[]>('/training/jobs', { orgId: activeOrgId ?? undefined, params: { limit: String(ENTITY_LIMIT * 2) } }),
    enabled,
    staleTime: 15_000,
  })

  const isLoading = enabled && (modelsQ.isLoading || deploymentsQ.isLoading || trainingQ.isLoading)

  const routeItems: CommandItem[] = useMemo(
    () =>
      [...NAV_ITEMS, ...HIDDEN_NAV_ITEMS].map((n) => ({
        id: `route:${n.to}`,
        label: tr(n.labelKey),
        sub: tr(n.subKey),
        to: n.to,
        kind: 'route' as const,
        keywords: n.keywords ?? '',
        hint: n.to,
      })),
    [t, i18n.language],
  )

  const entityItems: CommandItem[] = useMemo(() => {
    const out: CommandItem[] = []
    const models = (modelsQ.data ?? []) as Model[]
    for (const m of models.slice(0, ENTITY_LIMIT)) {
      out.push({
        id: `model:${m.id}`,
        label: m.name || shortId(m.id),
        sub: t('commandPalette.entityModel'),
        to: `/models/${m.id}`,
        kind: 'model',
        keywords: `${m.name} ${m.id} moxing`,
        hint: shortId(m.id),
      })
    }
    const deployments = (deploymentsQ.data ?? []) as Deployment[]
    for (const d of deployments.slice(0, ENTITY_LIMIT)) {
      out.push({
        id: `dep:${d.id}`,
        label: d.name || shortId(d.id),
        sub: t('commandPalette.entityDeployment'),
        to: `/deployments/${d.id}`,
        kind: 'deployment',
        keywords: `${d.name} ${d.id} ${d.gpuType ?? ''} bushu`,
        hint: `${d.state ?? ''} ${shortId(d.id)}`.trim(),
      })
    }
    const jobs = (trainingQ.data ?? []) as TrainingJob[]
    for (const j of jobs.slice(0, ENTITY_LIMIT)) {
      out.push({
        id: `train:${j.id}`,
        label: shortId(j.id),
        sub: t('commandPalette.entityTraining'),
        to: `/training/${j.id}`,
        kind: 'training',
        keywords: `${j.id} ${j.method ?? ''} ${j.state ?? ''} xunlian`,
        hint: `${j.method ?? ''} ${j.state ?? ''}`.trim(),
      })
    }
    return out
  }, [modelsQ.data, deploymentsQ.data, trainingQ.data, t, i18n.language])

  const allItems = useMemo(() => [...routeItems, ...entityItems], [routeItems, entityItems])

  const recentItems: CommandItem[] = useMemo(() => {
    if (!open) return []
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem('nav_recent')
      if (!raw) return []
      const parsed = JSON.parse(raw) as string[]
      if (!Array.isArray(parsed)) return []
      return parsed
        .slice(0, 4)
        .map((to) => [...NAV_ITEMS, ...HIDDEN_NAV_ITEMS].find((n) => n.to === to))
        .filter((n): n is (typeof NAV_ITEMS)[number] => Boolean(n))
        .map((n) => ({
          id: `recent:${n.to}`,
          label: tr(n.labelKey),
          sub: tr(n.subKey),
          to: n.to,
          kind: 'route' as const,
          keywords: n.keywords ?? '',
          hint: n.to,
        }))
    } catch {
      return []
    }
  }, [open, t, i18n.language])

  const filtered = useMemo(() => {
    if (!query.trim()) {
      if (recentItems.length) return [...recentItems, ...allItems]
      return allItems
    }
    return allItems.filter((it) => matches(query, [it.label, it.sub, it.keywords, it.hint ?? ''].join(' ')))
  }, [allItems, query, recentItems])

  // clamp activeIdx
  useEffect(() => {
    if (activeIdx >= filtered.length) setActiveIdx(filtered.length ? 0 : 0)
  }, [filtered.length, activeIdx])

  useEffect(() => {
    // keep focused option visible
    if (!listRef.current) return
    const el = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx])

  const close = useCallback(() => {
    setOpen(false)
  }, [])

  const openPalette = useCallback(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null
    setQuery('')
    setActiveIdx(0)
    setOpen(true)
  }, [])

  // global Cmd/Ctrl+K
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const isK = e.key.toLowerCase() === 'k'
      if ((e.metaKey || e.ctrlKey) && isK) {
        e.preventDefault()
        if (open) close()
        else openPalette()
      } else if (e.key === 'Escape' && open) {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close, openPalette])

  // focus + scroll lock
  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 20)
      const prevOverflow = document.documentElement.style.overflow
      const prevBodyOverflow = document.body.style.overflow
      document.documentElement.style.overflow = 'hidden'
      document.body.style.overflow = 'hidden'
      return () => {
        window.clearTimeout(t)
        document.documentElement.style.overflow = prevOverflow
        document.body.style.overflow = prevBodyOverflow
      }
    } else {
      // restore focus to trigger or previous focus
      const toFocus = triggerRef.current ?? prevFocusRef.current
      if (toFocus && typeof toFocus.focus === 'function') {
        // defer so overlay unmounts first
        window.setTimeout(() => toFocus.focus(), 0)
      }
    }
  }, [open])

  const doNavigate = useCallback(
    (item: CommandItem) => {
      close()
      navigate(item.to)
    },
    [close, navigate],
  )

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const cur = filtered[activeIdx]
      if (cur) doNavigate(cur)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPalette}
        aria-label={t('commandPalette.open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Meta+K Control+K"
        className="hidden h-9 items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-mono text-enterprise-muted transition-colors hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:inline-flex lg:inline-flex"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        <span className="hidden 2xl:inline">{t('common.search')}</span>
        <span className="hidden items-center gap-1 rounded-none border border-enterprise-border bg-enterprise-raised px-1.5 py-0.5 font-mono text-xs text-enterprise-muted 2xl:inline-flex">
          {SHORTCUT_LABEL}
        </span>
      </button>
      {/* mobile icon trigger — keeps palette reachable without keyboard */}
      <button
        type="button"
        onClick={openPalette}
        aria-label={t('commandPalette.open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface font-mono text-enterprise-muted transition-colors hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:hidden"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[10vh] sm:pt-[14vh]">
          {/* overlay */}
          <button
            type="button"
            aria-label={t('commandPalette.close')}
            onClick={close}
            className="absolute inset-0 bg-[#000]/60 backdrop-blur-sm"
            tabIndex={-1}
          />
          {/* dialog */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('commandPalette.title')}
            className="palette-panel relative flex max-h-[min(72vh,560px)] w-full max-w-[640px] flex-col overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface shadow-none"
          >
            {/* search input row */}
            <div className="flex items-center gap-3 border-b border-enterprise-border px-4 py-3">
              <Search className="h-5 w-5 shrink-0 text-enterprise-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActiveIdx(0)
                }}
                onKeyDown={onInputKeyDown}
                placeholder={t('commandPalette.placeholder')}
                aria-label={t('commandPalette.searchLabel')}
                aria-controls="palette-listbox"
                aria-activedescendant={filtered[activeIdx] ? `palette-opt-${filtered[activeIdx]!.id}` : undefined}
                className="h-8 w-full bg-transparent font-mono text-sm text-enterprise-text placeholder:text-enterprise-subtle focus:outline-none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
              <span className="hidden shrink-0 rounded-none border border-enterprise-border bg-enterprise-raised px-1.5 py-0.5 font-mono text-xs text-enterprise-muted sm:inline-flex">
                ESC
              </span>
            </div>

            {/* list */}
            <div ref={listRef} className="overflow-y-auto p-2" role="listbox" id="palette-listbox" aria-label={t('commandPalette.searchResults')}>
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 px-4 py-10 font-mono text-sm text-enterprise-muted" role="status" aria-live="polite" aria-busy="true">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('commandPalette.loading')}</span>
                </div>
              ) : filtered.length === 0 ? (
                <div className="px-4 py-10 text-center" role="status" aria-live="polite">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-none border border-dashed border-enterprise-border bg-enterprise-bg font-mono text-enterprise-muted">
                    <Search className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-3 font-mono text-sm font-semibold tracking-tight text-enterprise-text">{t('commandPalette.noResults')}</p>
                  <p className="mt-1 font-mono text-xs text-enterprise-muted">{t('commandPalette.noResultsHint')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* routes group */}
                  {(() => {
                    const isEmpty = !query.trim()
                    const recents = isEmpty ? filtered.filter((f) => f.id.startsWith('recent:')) : []
                    const routes = filtered.filter((f) => f.kind === 'route' && !f.id.startsWith('recent:'))
                    const entities = filtered.filter((f) => f.kind !== 'route')
                    const idxById = new Map<string, number>()
                    filtered.forEach((f, i) => idxById.set(f.id, i))
                    return (
                      <>
                        {recents.length ? (
                          <div>
                            <div className="px-2 pb-1 pt-1 font-mono text-xs tracking-wide text-enterprise-muted">{t('commandPalette.groupRecent')}</div>
                            <div className="space-y-1">
                              {recents.map((it) => {
                                const gIdx = idxById.get(it.id) ?? -1
                                const active = gIdx === activeIdx
                                return (
                                  <button
                                    key={it.id}
                                    id={`palette-opt-${it.id}`}
                                    data-idx={gIdx}
                                    role="option"
                                    aria-selected={active}
                                    onMouseEnter={() => setActiveIdx(gIdx)}
                                    onClick={() => doNavigate(it)}
                                    className={[
                                      'flex w-full h-9 items-center justify-between rounded-full px-4 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                                      active ? 'bg-enterprise-indigo text-white' : 'text-enterprise-text hover:bg-enterprise-raised',
                                    ].join(' ')}
                                  >
                                    <span className="flex items-center gap-2.5">
                                      <span className={['inline-flex h-7 w-7 items-center justify-center rounded-none border font-mono text-xs', active ? 'border-white/20 bg-[#FAFAFA]/15 text-white' : 'border-enterprise-border bg-enterprise-raised text-enterprise-muted'].join(' ')}>
                                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                      </span>
                                      <span className="font-medium tracking-tight">{it.label}</span>
                                      <span className={['font-mono text-xs tracking-wide', active ? 'text-white/80' : 'text-enterprise-muted'].join(' ')}>{it.sub}</span>
                                    </span>
                                    <span className={['hidden font-mono text-xs sm:inline', active ? 'text-white/70' : 'text-enterprise-muted'].join(' ')}>{it.hint}</span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ) : null}
                        {routes.length ? (
                          <div>
                            <div className="px-2 pb-1 pt-1 font-mono text-xs tracking-wide text-enterprise-muted">{t('commandPalette.groupPages')}</div>
                            <div className="space-y-1">
                              {routes.map((it) => {
                                const gIdx = idxById.get(it.id) ?? -1
                                const active = gIdx === activeIdx
                                return (
                                  <button
                                    key={it.id}
                                    id={`palette-opt-${it.id}`}
                                    data-idx={gIdx}
                                    role="option"
                                    aria-selected={active}
                                    onMouseEnter={() => setActiveIdx(gIdx)}
                                    onClick={() => doNavigate(it)}
                                    className={[
                                      'flex w-full h-9 items-center justify-between rounded-full px-4 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                                      active ? 'bg-enterprise-indigo text-white' : 'text-enterprise-text hover:bg-enterprise-raised',
                                    ].join(' ')}
                                  >
                                    <span className="flex items-center gap-2.5">
                                      <span className={['inline-flex h-7 w-7 items-center justify-center rounded-none border font-mono text-xs', active ? 'border-white/20 bg-[#FAFAFA]/15 text-white' : 'border-enterprise-border bg-enterprise-raised text-enterprise-muted'].join(' ')}>
                                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                      </span>
                                      <span className="font-medium tracking-tight">{it.label}</span>
                                      <span className={['font-mono text-xs tracking-wide', active ? 'text-white/80' : 'text-enterprise-muted'].join(' ')}>{it.sub}</span>
                                    </span>
                                    <span className={['hidden font-mono text-xs sm:inline', active ? 'text-white/70' : 'text-enterprise-muted'].join(' ')}>{it.hint}</span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ) : null}

                        {entities.length ? (
                          <div>
                            <div className="px-2 pb-1 pt-1 font-mono text-xs tracking-wide text-enterprise-muted">{t('commandPalette.groupEntities')}</div>
                            <div className="space-y-1">
                              {entities.map((it) => {
                                const gIdx = idxById.get(it.id) ?? -1
                                const active = gIdx === activeIdx
                                const Icon = it.kind === 'model' ? Box : it.kind === 'deployment' ? Rocket : GraduationCap
                                return (
                                  <button
                                    key={it.id}
                                    id={`palette-opt-${it.id}`}
                                    data-idx={gIdx}
                                    role="option"
                                    aria-selected={active}
                                    onMouseEnter={() => setActiveIdx(gIdx)}
                                    onClick={() => doNavigate(it)}
                                    className={[
                                      'flex w-full h-9 items-center justify-between gap-3 rounded-full px-4 text-left font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                                      active ? 'bg-enterprise-indigo text-white' : 'text-enterprise-text hover:bg-enterprise-raised',
                                    ].join(' ')}
                                  >
                                    <span className="flex min-w-0 items-center gap-2.5">
                                      <span className={['inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-none border', active ? 'border-white/20 bg-[#FAFAFA]/15 text-white' : 'border-enterprise-border bg-enterprise-raised text-enterprise-muted'].join(' ')}>
                                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                      </span>
                                      <span className="min-w-0">
                                        <span className="block truncate font-medium tracking-tight">{it.label}</span>
                                        <span className={['block truncate font-mono text-xs', active ? 'text-white/80' : 'text-enterprise-muted'].join(' ')}>{it.hint || it.sub}</span>
                                      </span>
                                    </span>
                                    <span className={['shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs', active ? 'border-white/20 bg-[#FAFAFA]/15 text-white' : 'border-enterprise-border bg-enterprise-raised text-enterprise-muted'].join(' ')}>
                                      {it.sub}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ) : null}
                      </>
                    )
                  })()}
                </div>
              )}
            </div>

            {/* footer hint */}
            <div className="flex items-center justify-between border-t border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-xs text-enterprise-muted">
              <span className="hidden sm:inline">{t('commandPalette.footer')}</span>
              <span className="sm:hidden">{t('commandPalette.footerMobile')}</span>
              <span className="hidden sm:inline">{t('commandPalette.shortcutHint')}</span>
            </div>
          </div>
        </div>
      ) : null}

      <style>{`@media (prefers-reduced-motion: no-preference) {
  .palette-panel { animation: paletteIn 140ms ease-out; }
  @keyframes paletteIn { from { opacity: 0; transform: translateY(4px) scale(0.99); } to { opacity: 1; transform: translateY(0) scale(1); } }
}`}</style>
    </>
  )
}
