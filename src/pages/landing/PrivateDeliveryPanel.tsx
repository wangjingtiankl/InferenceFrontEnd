import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Building2, ChevronDown, Cloud, FileCheck2, KeyRound, Layers, PackageCheck, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PrivateTopologyDiagram } from './PricingCharts'
import type { ContactInquiry, DeliveryTrack } from './content'
import { primaryBtn, secondaryBtn } from './shared'

const PRIMARY_OFFERS: ReadonlyArray<{
  key: 'dedicated' | 'handover'
  track: DeliveryTrack
  icon: LucideIcon
}> = [
  { key: 'dedicated', track: 'cloudDedicated', icon: Cloud },
  { key: 'handover', track: 'managedHandover', icon: PackageCheck },
]

const DELIVERY_ROWS: ReadonlyArray<{ key: 'r1' | 'r2' | 'r3' | 'r4'; icon: LucideIcon }> = [
  { key: 'r1', icon: Building2 },
  { key: 'r2', icon: KeyRound },
  { key: 'r3', icon: Layers },
  { key: 'r4', icon: FileCheck2 },
]

export function PrivateDeliveryPanel({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const [showOnPrem, setShowOnPrem] = useState(false)

  return (
    <div id="delivery-matrix" className="landing-panel mt-8 border border-enterprise-border bg-enterprise-surface">
      <div className="border-b border-enterprise-border bg-enterprise-bg px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-medium tracking-wide text-enterprise-indigo">
              {t('landing.pricing.delivery.private.badge')}
            </p>
            <h3 className="mt-1.5 font-serif text-2xl font-semibold leading-tight tracking-tight text-enterprise-text sm:text-3xl">
              {t('landing.pricing.delivery.private.title')}
            </h3>
          </div>
          <span className="border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs text-enterprise-muted">
            {t('landing.pricing.delivery.private.icpStrip')}
          </span>
        </div>
        <p className="mt-2.5 max-w-[72ch] text-sm leading-6 text-enterprise-muted">
          {t('landing.pricing.delivery.private.subtitle')}
        </p>
      </div>

      <div className="grid divide-y divide-enterprise-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {PRIMARY_OFFERS.map(({ key, track, icon: Icon }) => {
          const p = (suffix: string) => t(`landing.pricing.delivery.private.offers.${key}.${suffix}`)
          const bullets = [p('b1'), p('b2'), p('b3')]
          const isPrimary = key === 'dedicated'
          return (
            <div key={key} className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-enterprise-indigo">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{p('tag')}</span>
                  </span>
                  <span className="border border-enterprise-border bg-enterprise-bg px-2 py-0.5 font-mono text-[11px] text-enterprise-subtle">
                    {p('scope')}
                  </span>
                </div>
                <h4 className="mt-3 font-sans text-lg font-semibold text-enterprise-text">
                  {p('title')}
                </h4>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                  {p('desc')}
                </p>
                <ul className="mt-4 space-y-2 border-t border-enterprise-border pt-4 text-sm leading-6 text-enterprise-text">
                  {bullets.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border pt-5">
                <button
                  type="button"
                  onClick={() => onOpenContact({ track })}
                  className={`${isPrimary ? primaryBtn : secondaryBtn} group`}
                >
                  {p('cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </button>
                <span className="font-mono text-xs text-enterprise-subtle">
                  {p('meta')}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="border-t border-enterprise-border bg-enterprise-bg/60 px-6 py-5 sm:px-8">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DELIVERY_ROWS.map(({ key: rowKey, icon: Icon }) => (
            <div key={rowKey} className="min-w-0 border-l-2 border-enterprise-border pl-3">
              <dt className="inline-flex items-center gap-1.5 font-mono text-xs text-enterprise-subtle">
                <Icon className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                <span>{t(`landing.pricing.delivery.private.${rowKey}Key`)}</span>
              </dt>
              <dd className="mt-1 text-xs leading-5 text-enterprise-text sm:text-sm sm:leading-6">
                {t(`landing.pricing.delivery.private.${rowKey}Val`)}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 border-t border-enterprise-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              aria-expanded={showOnPrem}
              aria-controls="private-onprem-topology"
              onClick={() => setShowOnPrem((v) => !v)}
              className="inline-flex items-center gap-2 font-sans text-xs font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:text-sm"
            >
              <span>{t('landing.pricing.delivery.private.onPremToggle')}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-fast motion-reduce:transition-none ${showOnPrem ? 'rotate-180 text-enterprise-indigo' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => onOpenContact({ track: 'privateLicense' })}
              className="font-mono text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.pricing.delivery.private.cta')} →
            </button>
          </div>

          {showOnPrem ? (
            <div id="private-onprem-topology" className="motion-fade mt-4 space-y-3">
              <p className="text-xs leading-6 text-enterprise-muted">
                {t('landing.pricing.delivery.private.footNote')}
              </p>
              <PrivateTopologyDiagram />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
