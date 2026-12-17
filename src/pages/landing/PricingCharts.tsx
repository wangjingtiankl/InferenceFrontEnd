import { useTranslation } from 'react-i18next'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_TIER_ORDER,
  publicTableStartingRow,
  publicTierPrices,
  type PublicTier,
  type PublicWorkload,
} from '@/lib/publicRateCard'

const TIER_DAYS: Record<PublicTier, number> = {
  day: 1,
  week: 7,
  month: 30,
  quarter: 90,
}

export function TierSavingsStrip({
  tier,
  workload,
  locale,
}: {
  tier: PublicTier
  workload: PublicWorkload
  locale: 'zh' | 'en'
}) {
  const { t } = useTranslation()
  const directPrices = publicTierPrices(workload)
  const fallback = publicTableStartingRow()
  const prices = directPrices.length > 0 ? directPrices : (fallback?.prices ?? [])
  const dayEntry = prices.find((p) => p.tier === 'day')
  const currentEntry = prices.find((p) => p.tier === tier)
  if (!dayEntry || !currentEntry) return null

  const dayRate = dayEntry.cents / 100
  const currentDaily = currentEntry.cents / 100 / TIER_DAYS[tier]
  const savePct = Math.max(0, Math.round((1 - currentDaily / dayRate) * 100))

  const coords = PUBLIC_TIER_ORDER.map((option, idx) => {
    const found = prices.find((p) => p.tier === option)
    const ratio = found ? Math.max(0.25, Math.min(1, found.cents / 100 / TIER_DAYS[option] / dayRate)) : 0.4
    const x = 4 + idx * 14
    const y = 17 - ratio * 13
    return { option, x, y }
  })

  const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x} 19 L ${coords[0]!.x} 19 Z`

  return (
    <div
      role="region"
      aria-label={String(t('landing.pricing.dailyRate.aria'))}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border pt-3.5"
    >
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 50 20" className="block h-5 w-12 shrink-0 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="tsSparkArea" gradientUnits="userSpaceOnUse" x1={0} y1={2} x2={0} y2={19}>
              <stop offset="0%" stopColor="var(--ldg-indigo-b)" stopOpacity="0.32" />
              <stop offset="100%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#tsSparkArea)" />
          <path d={linePath} fill="none" stroke="var(--ldg-indigo-b)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          {coords.map((pt) => {
            const active = pt.option === tier
            return (
              <g key={pt.option} transform={`translate(${pt.x}, ${pt.y})`}>
                {active ? (
                  <circle cx={0} cy={0} r={5} fill="var(--ldg-indigo-b)" fillOpacity={0.28} className="ldg-breathe" />
                ) : null}
                <circle
                  cx={0}
                  cy={0}
                  r={active ? 2.4 : 1.5}
                  fill={active ? 'var(--ldg-indigo-c)' : 'var(--ldg-surface-deep)'}
                  stroke="var(--ldg-indigo-b)"
                  strokeWidth={1.2}
                />
              </g>
            )
          })}
        </svg>
        <p className="font-sans text-xs text-enterprise-muted">
          {t('landing.pricing.dailyRate.title')}{' '}
          <strong className="font-mono font-semibold tabular-nums text-enterprise-text">
            {formatCnyWhole(Math.round(currentDaily), { locale })}
            {t('landing.pricing.dailyRate.unit')}
          </strong>
        </p>
      </div>
      {savePct > 0 ? (
        <span className="border border-enterprise-success/35 bg-enterprise-success/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-enterprise-success">
          {t('landing.pricing.dailyRate.saveCompared', { pct: savePct })}
        </span>
      ) : (
        <span className="font-sans text-xs text-enterprise-subtle">
          {t('landing.pricing.dailyRate.hintLongTerm')}
        </span>
      )}
    </div>
  )
}

export function PrivateTopologyDiagram() {
  const { t } = useTranslation()

  const nodes = [
    { key: 'console', label: String(t('landing.pricing.delivery.private.topology.console')) },
    { key: 'loop', label: String(t('landing.pricing.delivery.private.topology.loop')) },
    { key: 'kit', label: String(t('landing.pricing.delivery.private.topology.kit')) },
  ]

  return (
    <div
      role="img"
      aria-label={String(t('landing.pricing.delivery.private.topology.aria'))}
      className="ldg-stage ldg-stage-glow-indigo border border-enterprise-border p-4 sm:p-5"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-sans text-xs font-semibold text-enterprise-text">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo ldg-breathe" />
          {t('landing.pricing.delivery.private.topology.perimeter')}
        </span>
        <span className="border border-enterprise-border-strong bg-enterprise-bg/80 px-2 py-0.5 font-mono text-[10.5px] text-enterprise-muted">
          {t('landing.pricing.delivery.private.topology.offline')}
        </span>
      </div>

      <div className="relative z-10 mt-3 grid grid-cols-[56px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[72px_minmax(0,1fr)]">
        <svg viewBox="0 0 72 96" className="block h-24 w-full" aria-hidden="true">
          <defs>
            <linearGradient id="pvShield" gradientUnits="userSpaceOnUse" x1={58} y1={8} x2={58} y2={88}>
              <stop offset="0%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--ldg-indigo-b)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
            </linearGradient>
            <filter id="pvBlur" x="-60%" y="-20%" width="220%" height="140%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>

          <line x1={4} y1={48} x2={44} y2={48} stroke="var(--ldg-stroke-mid)" strokeWidth={1.3} strokeDasharray="3 4" />
          <path d="M 35 42 L 42 48 L 35 54" fill="none" stroke="var(--ldg-stroke-mid)" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />

          <path d="M 60 8 Q 44 48 60 88" fill="none" stroke="url(#pvShield)" strokeWidth={6} opacity={0.28} filter="url(#pvBlur)" />
          <path d="M 60 8 Q 44 48 60 88" fill="none" stroke="url(#pvShield)" strokeWidth={2} />
          <path d="M 68 16 Q 55 48 68 80" fill="none" stroke="var(--ldg-stroke-soft)" strokeWidth={1} strokeDasharray="2 5" />
          <g transform="translate(52, 48)">
            <circle cx={0} cy={0} r={6} fill="none" stroke="var(--ldg-indigo-b)" strokeWidth={1.2} className="ldg-shield-ripple" />
            <circle cx={0} cy={0} r={2.4} fill="var(--ldg-indigo-c)" />
          </g>
        </svg>

        <div className="min-w-0">
          <svg viewBox="0 0 360 96" className="block h-24 w-full" aria-hidden="true">
            <defs>
              <radialGradient id="pvCoreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--ldg-indigo-b)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
              </radialGradient>
            </defs>

            <path
              d="M 60 48 C 96 18 144 18 180 48 C 216 78 264 78 300 48"
              fill="none"
              stroke="var(--ldg-stroke-soft)"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <path
              d="M 60 48 C 96 18 144 18 180 48 C 216 78 264 78 300 48"
              fill="none"
              stroke="var(--ldg-indigo-b)"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            <path
              d="M 60 48 C 96 18 144 18 180 48 C 216 78 264 78 300 48"
              pathLength={100}
              fill="none"
              stroke="var(--ldg-indigo-c)"
              strokeWidth={2.4}
              className="ldg-comet"
            />

            <path
              d="M 300 48 C 264 18 216 18 180 48 C 144 78 96 78 60 48"
              fill="none"
              stroke="var(--ldg-stroke-soft)"
              strokeWidth={1.2}
              strokeDasharray="3 5"
            />
            <path
              d="M 300 48 C 264 18 216 18 180 48 C 144 78 96 78 60 48"
              pathLength={100}
              fill="none"
              stroke="var(--ldg-mint-b)"
              strokeWidth={1.8}
              className="ldg-comet-slow ldg-comet-delay"
            />

            <circle cx={180} cy={48} r={34} fill="url(#pvCoreGlow)" />

            <g transform="translate(60, 48)">
              <rect x={-16} y={-16} width={32} height={32} rx={6} fill="var(--ldg-surface-chip)" stroke="var(--ldg-stroke-mid)" strokeWidth={1.2} />
              <rect x={-7} y={-6} width={14} height={3.5} rx={1} fill="var(--enterprise-subtle)" />
              <rect x={-7} y={1.5} width={9} height={3.5} rx={1} fill="var(--ldg-indigo-b)" />
            </g>

            <g transform="translate(180, 48)">
              <circle cx={0} cy={0} r={22} fill="var(--ldg-surface-chip)" stroke="var(--ldg-indigo-b)" strokeWidth={1.5} />
              <circle cx={0} cy={0} r={13} fill="none" stroke="var(--ldg-stroke-soft)" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={0} cy={0} r={4.5} fill="var(--ldg-indigo-c)" className="ldg-breathe" />
            </g>

            <g transform="translate(300, 48)">
              <rect x={-16} y={-16} width={32} height={32} rx={6} fill="var(--ldg-surface-chip)" stroke="var(--ldg-mint-b)" strokeOpacity={0.75} strokeWidth={1.2} />
              <path d="M -5.5 0 L -1.5 4 L 6.5 -4.5" fill="none" stroke="var(--ldg-mint-b)" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>

          <div className="mt-1 grid grid-cols-3 gap-2 border-t border-enterprise-border/70 pt-2.5 text-center">
            {nodes.map((node, idx) => (
              <div key={node.key} className="min-w-0">
                <span className="font-mono text-[10px] text-enterprise-subtle">{`0${idx + 1}`}</span>
                <p className="truncate font-sans text-xs font-medium text-enterprise-text">{node.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
