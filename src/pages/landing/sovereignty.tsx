import { useTranslation } from 'react-i18next'
import {
  FileSpreadsheet,
  Fingerprint,
  Lock,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader, useHeadReveal } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { ScrambleMetric, SpotlightFrame } from './fx/primitives'
import { SovereigntyMotif } from './fx/SovereigntyMotifs'
import { landingFrame, landingSectionAlt } from './shared'

const PILLARS: ReadonlyArray<{
  key: 'boundary' | 'ownership' | 'audit'
  metric: string
  metricTone: string
  iconTone: string
  icon: LucideIcon
  kickerKey: 'pillarBoundaryKicker' | 'pillarOwnershipKicker' | 'pillarAuditKicker'
  titleKey: 'pillarBoundaryTitle' | 'pillarOwnershipTitle' | 'pillarAuditTitle'
  descKey: 'boundary' | 'retrieval' | 'noStore'
}> = [
  {
    key: 'boundary',
    metric: '0 B',
    metricTone: 'text-enterprise-success',
    iconTone: 'text-enterprise-success',
    icon: ShieldCheck,
    kickerKey: 'pillarBoundaryKicker',
    titleKey: 'pillarBoundaryTitle',
    descKey: 'boundary',
  },
  {
    key: 'ownership',
    metric: '100%',
    metricTone: 'text-enterprise-indigo',
    iconTone: 'text-enterprise-indigo',
    icon: Lock,
    kickerKey: 'pillarOwnershipKicker',
    titleKey: 'pillarOwnershipTitle',
    descKey: 'retrieval',
  },
  {
    key: 'audit',
    metric: 'SHA-256',
    metricTone: 'text-enterprise-text',
    iconTone: 'text-enterprise-indigo',
    icon: Fingerprint,
    kickerKey: 'pillarAuditKicker',
    titleKey: 'pillarAuditTitle',
    descKey: 'noStore',
  },
]

const ARTIFACT_ICONS: ReadonlyArray<LucideIcon> = [
  PackageCheck,
  FileSpreadsheet,
  Terminal,
  ReceiptText,
]

export function SovereigntySection() {
  const { t } = useTranslation()
  const { ref: pillarsRef, inView: pillarsInView } = useHeadReveal()

  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={landingSectionAlt}>
      <div className={landingFrame}>
        <SectionHeader
          eyebrow={String(t('landing.sovereignty.eyebrow'))}
          index={sectionIndex('sovereignty')}
          title={String(t('landing.sovereignty.title'))}
          subtitle={String(t('landing.sovereignty.subtitle'))}
          align="left"
          titleId="sovereignty-title"
        />

        <div ref={pillarsRef}>
          <SpotlightFrame className="landing-panel mt-10 border border-enterprise-border bg-enterprise-surface">
            <RevealGrid className="grid divide-y divide-enterprise-border lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon
                return (
                  <div
                    key={pillar.key}
                    className="ldg-brackets group flex min-w-0 flex-col p-6 transition-colors duration-fast hover:bg-enterprise-raised/25 sm:p-7"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-enterprise-subtle">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-transform duration-fast group-hover:scale-110 motion-reduce:transform-none ${pillar.iconTone}`}
                          aria-hidden="true"
                        />
                        <span>{t(`landing.sovereignty.${pillar.kickerKey}`)}</span>
                      </span>
                    </div>
                    <div className={`mt-4 font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl ${pillar.metricTone}`}>
                      {pillar.key === 'audit' ? (
                        <ScrambleMetric text={pillar.metric} trigger={pillarsInView ? 1 : 0} />
                      ) : (
                        pillar.metric
                      )}
                    </div>
                    <SovereigntyMotif kind={pillar.key} />
                    <h3 className="mt-3 font-sans text-base font-semibold leading-snug text-enterprise-text">
                      {t(`landing.sovereignty.${pillar.titleKey}`)}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                      {String(t(`landing.sovereignty.${pillar.descKey}`)).replace(/\n/g, ' ')}
                    </p>
                  </div>
                )
              })}
            </RevealGrid>
          </SpotlightFrame>
        </div>

        <SpotlightFrame className="landing-panel mt-6 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>

          <RevealGrid className="grid divide-y divide-enterprise-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {DELIVERABLE_ARTIFACTS.map((item, idx) => {
              const Icon = ARTIFACT_ICONS[idx] ?? FileSpreadsheet
              return (
                <div
                  key={item.fileKey}
                  className={`ldg-brackets group flex min-w-0 flex-col gap-2 p-5 transition-colors duration-fast hover:bg-enterprise-raised/40 sm:p-6 ${
                    idx >= 2 ? 'sm:border-t sm:border-enterprise-border lg:border-t-0' : ''
                  } ${idx % 2 === 1 ? 'sm:border-l sm:border-enterprise-border lg:border-l-0' : ''}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium tabular-nums text-enterprise-subtle transition-colors duration-fast group-hover:text-enterprise-indigo">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Icon
                      className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo transition-transform duration-fast group-hover:-translate-y-0.5 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                    <span className="font-sans text-sm font-semibold text-enterprise-text">
                      {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                    </span>
                  </div>
                  <div className="truncate font-mono text-xs font-medium text-enterprise-indigo">
                    {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                  </div>
                  <p className="font-sans text-xs leading-5 text-enterprise-muted">
                    {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                  </p>
                </div>
              )
            })}
          </RevealGrid>
          <p className="border-t border-enterprise-border bg-enterprise-bg px-5 py-2.5 font-sans text-xs leading-5 text-enterprise-subtle sm:px-6">
            {t('landing.sovereignty.licenseLine')}
          </p>
        </SpotlightFrame>
      </div>
    </section>
  )
}
