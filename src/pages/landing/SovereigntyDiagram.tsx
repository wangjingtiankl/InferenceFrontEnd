import { useTranslation } from 'react-i18next'
import {
  Ban,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  Fingerprint,
  Layers,
  Lock,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type ExitNode = {
  index: number
  icon: LucideIcon
  roleKey: 'a2Role' | 'a1Role' | 'a3Role' | 'a4Role'
  tagKey: 'exitWeight' | 'exitEval' | 'exitApi' | 'exitLedger'
  tone: 'indigo' | 'mint'
}

const EXIT_NODES: ReadonlyArray<ExitNode> = [
  { index: 0, icon: PackageCheck, roleKey: 'a2Role', tagKey: 'exitWeight', tone: 'indigo' },
  { index: 1, icon: FileSpreadsheet, roleKey: 'a1Role', tagKey: 'exitEval', tone: 'indigo' },
  { index: 2, icon: Terminal, roleKey: 'a3Role', tagKey: 'exitApi', tone: 'mint' },
  { index: 3, icon: ReceiptText, roleKey: 'a4Role', tagKey: 'exitLedger', tone: 'mint' },
]

type PillarCard = {
  key: 'boundary' | 'ownership' | 'audit'
  icon: LucideIcon
  targetIndex: number
  matchIndices: ReadonlyArray<number>
  titleKey: 'pillarBoundaryTitle' | 'pillarOwnershipTitle' | 'pillarAuditTitle'
  descKey: 'boundary' | 'retrieval' | 'noStore'
  tone: 'mint' | 'indigo'
}

const PILLARS: ReadonlyArray<PillarCard> = [
  {
    key: 'boundary',
    icon: ShieldCheck,
    targetIndex: 2,
    matchIndices: [2],
    titleKey: 'pillarBoundaryTitle',
    descKey: 'boundary',
    tone: 'mint',
  },
  {
    key: 'ownership',
    icon: Lock,
    targetIndex: 0,
    matchIndices: [0],
    titleKey: 'pillarOwnershipTitle',
    descKey: 'retrieval',
    tone: 'indigo',
  },
  {
    key: 'audit',
    icon: Fingerprint,
    targetIndex: 1,
    matchIndices: [1, 3],
    titleKey: 'pillarAuditTitle',
    descKey: 'noStore',
    tone: 'indigo',
  },
]

function WirePath({
  d,
  active,
  tone,
  dashed,
  delayed,
}: {
  d: string
  active: boolean
  tone: 'indigo' | 'mint'
  dashed?: boolean
  delayed?: boolean
}) {
  const core = tone === 'mint' ? 'var(--ldg-mint-b)' : 'var(--ldg-indigo-b)'
  const comet = tone === 'mint' ? 'var(--ldg-mint-c)' : 'var(--ldg-indigo-c)'
  return (
    <g>
      <path
        d={d}
        stroke="var(--ldg-stroke-soft)"
        strokeWidth={active ? 2.5 : 1.75}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={d}
        stroke={active ? core : 'var(--ldg-stroke-mid)'}
        strokeOpacity={active ? 0.9 : 0.35}
        strokeWidth={active ? 1.5 : 1}
        strokeDasharray={dashed ? '4 4' : undefined}
        strokeLinecap="round"
        fill="none"
      />
      {active ? (
        <path
          d={d}
          pathLength={100}
          stroke={comet}
          strokeWidth={2.2}
          fill="none"
          className={`ldg-comet${delayed ? ' ldg-comet-delay' : ''}`}
        />
      ) : null}
    </g>
  )
}

export function SovereigntyDiagram({
  activeIndex,
  onSelect,
}: {
  activeIndex: number
  onSelect: (index: number) => void
}) {
  const { t } = useTranslation()
  const assetActive = activeIndex === 0 || activeIndex === 1
  const runtimeActive = activeIndex === 2 || activeIndex === 3

  return (
    <div
      role="region"
      aria-label={String(t('landing.sovereignty.diagram.aria'))}
      className="landing-panel mt-10 border border-enterprise-border bg-enterprise-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-1.5 w-1.5 shrink-0 ${
              runtimeActive ? 'bg-enterprise-success' : 'bg-enterprise-indigo'
            } landing-status-pulse`}
            aria-hidden="true"
          />
          <span className="font-mono text-xs font-semibold tracking-wide text-enterprise-text">
            {t('landing.sovereignty.diagram.blueprintTitle')}
          </span>
        </div>
        <span className="font-sans text-xs text-enterprise-subtle">
          {t('landing.sovereignty.diagram.blueprintHint')}
        </span>
      </div>

      <div
        className={`ldg-stage ${
          runtimeActive ? 'ldg-stage-glow-mint' : 'ldg-stage-glow-indigo'
        } border-b border-enterprise-border px-4 py-6 sm:px-6`}
      >
        <div className="relative z-10 hidden lg:grid lg:grid-cols-[188px_56px_1fr_64px_212px] lg:items-center">
          <div className="flex h-[268px] flex-col justify-between gap-3.5">
            <div
              className={`flex flex-1 flex-col justify-between border bg-enterprise-surface p-3.5 transition-opacity duration-fast ${
                assetActive ? 'border-enterprise-indigo/55 opacity-100' : 'border-enterprise-border opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-enterprise-subtle">
                  <Layers className="h-3.5 w-3.5 text-enterprise-indigo" aria-hidden="true" />
                  <span>{t('landing.sovereignty.diagram.zoneUpstream')}</span>
                </span>
                <span className="font-mono text-[10px] text-enterprise-indigo">
                  {t('landing.sovereignty.diagram.readOnlyPull')}
                </span>
              </div>
              <div>
                <div className="font-mono text-xs font-semibold text-enterprise-text">
                  {t('landing.sovereignty.diagram.upstreamSource')}
                </div>
                <div className="mt-0.5 font-sans text-[11px] text-enterprise-subtle">
                  {t('landing.sovereignty.diagram.noCopy')}
                </div>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between border border-enterprise-border-strong bg-enterprise-surface p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-enterprise-subtle">
                  <Database className="h-3.5 w-3.5 text-enterprise-success" aria-hidden="true" />
                  <span>{t('landing.sovereignty.diagram.zoneYours')}</span>
                </span>
                <span className="font-mono text-[10px] text-enterprise-success">
                  {t('landing.sovereignty.diagram.ramOnly')}
                </span>
              </div>
              <div>
                <div className="font-sans text-xs font-semibold text-enterprise-text">
                  {t('landing.sovereignty.diagram.yourInputs')}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-enterprise-subtle">
                  {t('landing.sovereignty.diagram.yourInputsMeta')}
                </div>
              </div>
            </div>
          </div>

          <svg viewBox="0 0 56 268" className="h-[268px] w-full overflow-visible" aria-hidden="true">
            <WirePath d="M 0 62 C 24 62, 30 62, 56 62" active={assetActive} tone="indigo" dashed />
            <WirePath d="M 0 206 C 26 206, 30 78, 56 78" active={assetActive} tone="indigo" delayed />
            <WirePath d="M 0 206 C 24 206, 30 206, 56 206" active={runtimeActive} tone="mint" />
          </svg>

          <div className="flex h-[268px] flex-col justify-between gap-3.5">
            <button
              type="button"
              onClick={() => onSelect(assetActive ? (activeIndex === 0 ? 1 : 0) : 0)}
              className={`group flex flex-1 flex-col justify-between border bg-enterprise-surface/95 p-4 text-left transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                assetActive
                  ? 'border-enterprise-indigo/70 opacity-100 shadow-hairline'
                  : 'border-enterprise-border opacity-60 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-enterprise-text">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                  <span>{t('landing.sovereignty.diagram.vaultTitle')}</span>
                </span>
                <span className="border border-enterprise-indigo/35 bg-enterprise-indigo/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-enterprise-indigo">
                  {t('landing.sovereignty.diagram.orgOwned')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="border border-enterprise-border bg-enterprise-bg/80 px-2.5 py-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-enterprise-text">
                    <Download className="h-3 w-3 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                    <span className="truncate">adapter.safetensors</span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-enterprise-subtle">
                    {t('landing.sovereignty.diagram.exportTarget')}
                  </div>
                </div>
                <div className="border border-enterprise-border bg-enterprise-bg/80 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-semibold text-enterprise-text">
                    <span className="truncate">ver_01JFC98H4P</span>
                    <span className="shrink-0 text-enterprise-success">✓</span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-enterprise-subtle">
                    {t('landing.sovereignty.diagram.vaultLineage')}
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSelect(runtimeActive ? (activeIndex === 2 ? 3 : 2) : 2)}
              className={`group flex flex-1 flex-col justify-between border bg-enterprise-surface/95 p-4 text-left transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                runtimeActive
                  ? 'border-enterprise-success/65 opacity-100 shadow-hairline'
                  : 'border-enterprise-border opacity-60 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-enterprise-text">
                  <Cpu className="h-3.5 w-3.5 shrink-0 text-enterprise-success" aria-hidden="true" />
                  <span>{t('landing.sovereignty.diagram.gateTitle')}</span>
                </span>
                <span className="font-mono text-[10px] font-semibold text-enterprise-success">
                  {t('landing.sovereignty.diagram.gatePass')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="ldg-bar-hatch flex items-center justify-between gap-2 px-2.5 py-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-sans text-[11px] font-medium text-enterprise-muted line-through decoration-enterprise-danger/80">
                    <Ban className="h-3.5 w-3.5 shrink-0 text-enterprise-danger" aria-hidden="true" />
                    <span className="truncate">{t('landing.sovereignty.diagram.diskTraining')}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] font-semibold text-enterprise-danger">
                    {t('landing.sovereignty.diagram.blockedZero')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border border-enterprise-success/40 bg-enterprise-success/10 px-2.5 py-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-sans text-[11px] font-semibold text-enterprise-text">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-enterprise-success" aria-hidden="true" />
                    <span className="truncate">{t('landing.sovereignty.diagram.meteringOnly')}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-enterprise-success">
                    200
                  </span>
                </div>
              </div>
            </button>
          </div>

          <svg viewBox="0 0 64 268" className="h-[268px] w-full overflow-visible" aria-hidden="true">
            <WirePath d="M 0 56 C 28 56, 34 28, 64 28" active={activeIndex === 0} tone="indigo" />
            <WirePath d="M 0 72 C 28 72, 34 98, 64 98" active={activeIndex === 1} tone="indigo" />
            <WirePath d="M 0 198 C 28 198, 34 170, 64 170" active={activeIndex === 2} tone="mint" />
            <WirePath d="M 0 214 C 28 214, 34 240, 64 240" active={activeIndex === 3} tone="mint" />
          </svg>

          <div className="flex h-[268px] flex-col justify-between gap-2">
            {EXIT_NODES.map((node) => {
              const Icon = node.icon
              const isActive = activeIndex === node.index
              const activeCls =
                node.tone === 'mint'
                  ? 'border-enterprise-success/75 bg-enterprise-raised opacity-100'
                  : 'border-enterprise-indigo/75 bg-enterprise-raised opacity-100'
              const iconTone = isActive
                ? node.tone === 'mint'
                  ? 'text-enterprise-success'
                  : 'text-enterprise-indigo'
                : 'text-enterprise-subtle'
              return (
                <button
                  key={node.index}
                  type="button"
                  onClick={() => onSelect(node.index)}
                  aria-pressed={isActive}
                  className={`flex flex-1 items-center justify-between gap-2 border px-3 py-2 text-left transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                    isActive
                      ? activeCls
                      : 'border-enterprise-border bg-enterprise-surface/85 opacity-70 hover:border-enterprise-border-strong hover:opacity-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-mono text-[10px] font-semibold tabular-nums ${iconTone}`}>
                        {String(node.index + 1).padStart(2, '0')}
                      </span>
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconTone}`} aria-hidden="true" />
                      <span className="truncate font-sans text-xs font-semibold text-enterprise-text">
                        {t(`landing.sovereignty.artifacts.${node.roleKey}`)}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-enterprise-subtle">
                      {t(`landing.sovereignty.diagram.${node.tagKey}`)}
                    </div>
                  </div>
                  <span
                    className={`h-2 w-2 shrink-0 ${
                      isActive
                        ? node.tone === 'mint'
                          ? 'bg-enterprise-success'
                          : 'bg-enterprise-indigo'
                        : 'bg-enterprise-border-strong'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative z-10 grid gap-3 sm:grid-cols-2 lg:hidden">
          <button
            type="button"
            onClick={() => onSelect(0)}
            className={`flex flex-col gap-2 border bg-enterprise-surface p-4 text-left ${
              assetActive ? 'border-enterprise-indigo/70' : 'border-enterprise-border'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-enterprise-text">
                <Lock className="h-3.5 w-3.5 text-enterprise-indigo" aria-hidden="true" />
                <span>{t('landing.sovereignty.diagram.vaultTitle')}</span>
              </span>
              <span className="font-mono text-[10px] text-enterprise-indigo">
                {t('landing.sovereignty.diagram.orgOwned')}
              </span>
            </div>
            <div className="font-mono text-[11px] text-enterprise-muted">
              {t('landing.sovereignty.diagram.upstreamSource')} → adapter.safetensors → {t('landing.sovereignty.diagram.exportTarget')}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelect(2)}
            className={`flex flex-col gap-2 border bg-enterprise-surface p-4 text-left ${
              runtimeActive ? 'border-enterprise-success/65' : 'border-enterprise-border'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-enterprise-text">
                <Cpu className="h-3.5 w-3.5 text-enterprise-success" aria-hidden="true" />
                <span>{t('landing.sovereignty.diagram.gateTitle')}</span>
              </span>
              <span className="font-mono text-[10px] font-semibold text-enterprise-danger">
                {t('landing.sovereignty.diagram.blockedZero')}
              </span>
            </div>
            <div className="font-mono text-[11px] text-enterprise-muted">
              {t('landing.sovereignty.diagram.ramOnly')} · {t('landing.sovereignty.diagram.meteringOnly')}
            </div>
          </button>
        </div>
      </div>

      <div className="grid divide-y divide-enterprise-border lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon
          const isActive = pillar.matchIndices.includes(activeIndex)
          return (
            <button
              key={pillar.key}
              type="button"
              onClick={() => onSelect(pillar.targetIndex)}
              aria-pressed={isActive}
              className={`group relative flex min-w-0 flex-col gap-1.5 p-5 text-left transition-colors duration-fast focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo ${
                isActive ? 'bg-enterprise-raised/70' : 'bg-enterprise-surface hover:bg-enterprise-raised/40'
              }`}
            >
              {isActive ? (
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] ${
                    pillar.tone === 'mint' ? 'bg-enterprise-success' : 'bg-enterprise-indigo'
                  }`}
                />
              ) : null}
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? pillar.tone === 'mint'
                        ? 'text-enterprise-success'
                        : 'text-enterprise-indigo'
                      : 'text-enterprise-subtle group-hover:text-enterprise-muted'
                  }`}
                  aria-hidden="true"
                />
                <h3 className="font-sans text-sm font-semibold leading-snug text-enterprise-text sm:text-base">
                  {t(`landing.sovereignty.${pillar.titleKey}`)}
                </h3>
              </div>
              <p className="text-xs leading-6 text-enterprise-muted sm:text-sm">
                {String(t(`landing.sovereignty.${pillar.descKey}`)).replace(/\n/g, ' ')}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
