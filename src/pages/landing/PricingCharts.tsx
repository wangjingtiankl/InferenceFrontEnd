import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Cpu, FileCheck2, Globe, Terminal } from 'lucide-react'
import { motion } from 'motion/react'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_TIER_ORDER,
  publicTableStartingRow,
  publicTierPrices,
  type PublicTier,
  type PublicWorkload,
} from '@/lib/publicRateCard'
import { useHeadReveal } from './chrome'
import { EASE_EDITORIAL, RollingNumber, SPRING_SNAPPY } from './fx/primitives'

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
  const { ref, inView } = useHeadReveal()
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

  const activePt = coords.find((pt) => pt.option === tier) ?? coords[0]!
  const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x} 19 L ${coords[0]!.x} 19 Z`

  return (
    <div
      ref={ref}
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
          <motion.path
            d={areaPath}
            fill="url(#tsSparkArea)"
            initial={false}
            animate={{ opacity: inView ? 1 : 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: EASE_EDITORIAL }}
          />
          <motion.path
            d={linePath}
            fill="none"
            stroke="var(--ldg-indigo-b)"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: inView ? 1 : 0 }}
            transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
          />
          {coords.map((pt) => (
            <circle
              key={pt.option}
              cx={pt.x}
              cy={pt.y}
              r={1.5}
              fill="var(--ldg-surface-deep)"
              stroke="var(--ldg-indigo-b)"
              strokeWidth={1.1}
            />
          ))}
          <motion.g
            initial={false}
            animate={{ x: activePt.x, y: activePt.y }}
            transition={SPRING_SNAPPY}
          >
            <circle cx={0} cy={0} r={5.4} fill="var(--ldg-indigo-b)" fillOpacity={0.28} className="ldg-breathe" />
            <circle
              cx={0}
              cy={0}
              r={2.5}
              fill="var(--ldg-indigo-c)"
              stroke="var(--ldg-indigo-b)"
              strokeWidth={1.2}
            />
          </motion.g>
        </svg>
        <p className="font-sans text-xs text-enterprise-muted">
          {t('landing.pricing.dailyRate.title')}{' '}
          <strong className="font-mono font-semibold tabular-nums text-enterprise-text">
            <RollingNumber
              value={Math.round(currentDaily)}
              format={(n) => formatCnyWhole(Math.round(n), { locale })}
            />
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
    {
      key: 'console',
      icon: Terminal,
      label: String(t('landing.delivery.topology.console')),
      meta: String(t('landing.delivery.topology.consoleMeta')),
      accent: false,
    },
    {
      key: 'loop',
      icon: Cpu,
      label: String(t('landing.delivery.topology.loop')),
      meta: String(t('landing.delivery.topology.loopMeta')),
      accent: true,
    },
    {
      key: 'kit',
      icon: FileCheck2,
      label: String(t('landing.delivery.topology.kit')),
      meta: String(t('landing.delivery.topology.kitMeta')),
      accent: false,
    },
  ] as const

  return (
    <div
      role="img"
      aria-label={String(t('landing.delivery.topology.aria'))}
      className="ldg-stage border border-enterprise-border p-4 sm:p-5"
    >
      <div className="relative z-10 flex flex-col" aria-hidden="true">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-enterprise-danger/35 bg-enterprise-danger/10 px-3 py-2">
          <span className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-enterprise-muted line-through decoration-enterprise-danger/70">
            <Globe className="h-3.5 w-3.5 shrink-0 text-enterprise-danger/80" />
            <span>{t('landing.delivery.topology.externalNet')}</span>
          </span>
          <span className="font-mono text-[10px] font-semibold text-enterprise-danger">
            {t('landing.delivery.topology.blocked')}
          </span>
        </div>

        <div className="flex h-8 items-center justify-center">
          <svg viewBox="0 0 40 32" className="h-8 w-10 overflow-visible" fill="none">
            <line
              x1={20}
              y1={0}
              x2={20}
              y2={32}
              stroke="var(--enterprise-danger)"
              strokeOpacity={0.5}
              strokeWidth={1.3}
              strokeDasharray="2.5 2.5"
            />
            <circle
              cx={20}
              cy={10}
              r={2.2}
              fill="var(--enterprise-danger)"
              className="ldg-airgap-probe"
            />
            <circle
              cx={20}
              cy={16}
              r={8}
              stroke="var(--enterprise-danger)"
              strokeWidth={1.1}
              className="ldg-airgap-ripple"
            />
            <circle
              cx={20}
              cy={16}
              r={7.5}
              fill="var(--ldg-surface-deep)"
              stroke="var(--enterprise-danger)"
              strokeOpacity={0.85}
              strokeWidth={1.2}
            />
            <path
              d="M 17.4 13.4 L 22.6 18.6 M 22.6 13.4 L 17.4 18.6"
              stroke="var(--enterprise-danger)"
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="border border-enterprise-indigo/45 bg-enterprise-surface/95 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border pb-2.5">
            <span className="inline-flex items-center gap-2 font-sans text-xs font-semibold text-enterprise-text">
              <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-indigo ldg-breathe" />
              {t('landing.delivery.topology.perimeter')}
            </span>
            <span className="border border-enterprise-success/35 bg-enterprise-success/10 px-2 py-0.5 font-mono text-[10px] font-medium text-enterprise-success">
              {t('landing.delivery.topology.offline')}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_22px_minmax(0,1fr)_22px_minmax(0,1fr)] sm:items-stretch sm:gap-1.5">
            {nodes.map((node, idx) => {
              const Icon = node.icon
              return (
                <Fragment key={node.key}>
                  <div
                    className={`flex min-w-0 flex-col justify-between gap-2.5 border px-3 py-2.5 ${
                      node.accent
                        ? 'border-enterprise-indigo/45 bg-enterprise-indigo/10'
                        : 'border-enterprise-border bg-enterprise-bg/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          node.accent ? 'text-enterprise-indigo' : 'text-enterprise-muted'
                        }`}
                      />
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          node.accent ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-subtle'
                        }`}
                      >
                        {`0${idx + 1}`}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-sans text-xs font-semibold leading-snug text-enterprise-text">
                        {node.label}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-enterprise-subtle">
                        {node.meta}
                      </p>
                    </div>
                  </div>
                  {idx < nodes.length - 1 ? (
                    <div className="hidden items-center justify-center sm:flex">
                      <svg viewBox="0 0 22 12" className="h-3 w-[22px]" fill="none">
                        <line x1={1} y1={6} x2={18} y2={6} stroke="var(--ldg-stroke-mid)" strokeWidth={1.3} />
                        <line
                          x1={1}
                          y1={6}
                          x2={18}
                          y2={6}
                          pathLength={100}
                          stroke="var(--ldg-indigo-b)"
                          strokeWidth={1.8}
                          className="ldg-comet-slow"
                        />
                        <path
                          d="M 14.5 2.8 L 19 6 L 14.5 9.2"
                          stroke="var(--ldg-indigo-b)"
                          strokeWidth={1.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  ) : null}
                </Fragment>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
