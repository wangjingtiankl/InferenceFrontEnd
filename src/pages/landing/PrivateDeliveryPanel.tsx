import { useTranslation } from 'react-i18next'
import { Building2, FileCheck2, KeyRound, Layers } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PrivateTopologyDiagram } from './PricingCharts'
import { primaryBtn } from './shared'

const DELIVERY_ROWS: ReadonlyArray<{ key: 'r1' | 'r2' | 'r3' | 'r4'; icon: LucideIcon }> = [
  { key: 'r1', icon: Building2 },
  { key: 'r2', icon: KeyRound },
  { key: 'r3', icon: Layers },
  { key: 'r4', icon: FileCheck2 },
]

export function PrivateDeliveryPanel({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  return (
    <div id="delivery-matrix" className="landing-panel mt-8 border border-enterprise-border border-t-2 border-t-enterprise-indigo bg-enterprise-surface p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-5">
          <p className="font-mono text-xs font-medium tracking-wide text-enterprise-indigo">
            {t('landing.pricing.delivery.private.badge')}
          </p>
          <h3 className="mt-2 font-serif text-2xl font-semibold leading-tight tracking-tight text-enterprise-text sm:text-3xl">
            {t('landing.pricing.delivery.private.title')}
          </h3>
          <p className="mt-3 text-sm leading-7 text-enterprise-muted">
            {t('landing.pricing.delivery.private.subtitle')}
          </p>
          <div className="mt-6 flex flex-col items-start gap-3">
            <button type="button" onClick={onOpenContact} className={`${primaryBtn} group`}>
              {t('landing.pricing.delivery.private.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </button>
            <span className="font-sans text-xs text-enterprise-subtle">
              {t('landing.pricing.delivery.private.footNote')}
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-7">
          <PrivateTopologyDiagram />

          <dl className="divide-y divide-enterprise-border border-y border-enterprise-border">
            {DELIVERY_ROWS.map(({ key: rowKey, icon: Icon }) => (
              <div key={rowKey} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 py-3 text-sm leading-6">
                <dt className="inline-flex items-center gap-1.5 font-mono text-xs leading-6 text-enterprise-subtle">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                  <span>{t(`landing.pricing.delivery.private.${rowKey}Key`)}</span>
                </dt>
                <dd className="text-enterprise-text">
                  {t(`landing.pricing.delivery.private.${rowKey}Val`)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}
