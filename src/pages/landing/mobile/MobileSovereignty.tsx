import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileSpreadsheet, Fingerprint, Lock, PackageCheck, ReceiptText, ShieldCheck, Terminal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { motionSafeScrollBehavior, prefersReducedMotion } from '@/lib/motion'
import { useHeadReveal } from '../chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from '../content'
import { EASE_EDITORIAL, ScrambleMetric } from '../fx/primitives'
import { SovereigntyMotif } from '../fx/SovereigntyMotifs'
import { MobileSectionHead, mobileFrame, mobileWideFrame } from './MobilePrimitives'

const PILLARS: ReadonlyArray<{
  key: 'boundary' | 'ownership' | 'audit'
  code: string
  stamp: string
  metric: string
  tone: string
  borderTone: string
  ambient: string
  sizeClass: string
  icon: LucideIcon
  kickerKey: 'pillarBoundaryKicker' | 'pillarOwnershipKicker' | 'pillarAuditKicker'
  titleKey: 'pillarBoundaryTitle' | 'pillarOwnershipTitle' | 'pillarAuditTitle'
  descKey: 'boundary' | 'retrieval' | 'noStore'
}> = [
  {
    key: 'boundary',
    code: '02.1',
    stamp: 'RAM-ONLY',
    metric: '0 B',
    tone: 'text-enterprise-success',
    borderTone: 'border-l-enterprise-success',
    ambient: 'ldg-m-ambient-mint',
    sizeClass: 'ldg-m-display-num',
    icon: ShieldCheck,
    kickerKey: 'pillarBoundaryKicker',
    titleKey: 'pillarBoundaryTitle',
    descKey: 'boundary',
  },
  {
    key: 'ownership',
    code: '02.2',
    stamp: 'PORTABLE',
    metric: '100%',
    tone: 'text-enterprise-indigo',
    borderTone: 'border-l-enterprise-indigo',
    ambient: 'ldg-m-ambient-indigo',
    sizeClass: 'ldg-m-display-num',
    icon: Lock,
    kickerKey: 'pillarOwnershipKicker',
    titleKey: 'pillarOwnershipTitle',
    descKey: 'retrieval',
  },
  {
    key: 'audit',
    code: '02.3',
    stamp: 'VERIFIED',
    metric: 'SHA-256',
    tone: 'text-enterprise-text',
    borderTone: 'border-l-enterprise-border-strong',
    ambient: 'ldg-m-ambient-indigo',
    sizeClass: 'text-[40px] leading-none tracking-[-0.03em]',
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

export function MobileSovereignty() {
  const { t } = useTranslation()
  const reduced = prefersReducedMotion()
  const { ref: pillarsRef, inView: pillarsInView } = useHeadReveal()
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [activeArtifact, setActiveArtifact] = useState(0)

  const onSnapScroll = () => {
    const el = scrollerRef.current
    if (!el || el.clientWidth <= 0) return
    const first = el.firstElementChild as HTMLElement | null
    const step = first ? first.offsetWidth + 14 : el.clientWidth * 0.78
    const idx = Math.max(0, Math.min(DELIVERABLE_ARTIFACTS.length - 1, Math.round(el.scrollLeft / Math.max(1, step))))
    if (idx !== activeArtifact) setActiveArtifact(idx)
  }

  const scrollToArtifact = (idx: number) => {
    const el = scrollerRef.current
    if (!el) return
    const first = el.firstElementChild as HTMLElement | null
    const step = first ? first.offsetWidth + 14 : el.clientWidth * 0.78
    setActiveArtifact(idx)
    el.scrollTo?.({ left: idx * step, behavior: motionSafeScrollBehavior() })
  }

  return (
    <section
      id="sovereignty"
      aria-labelledby="sovereignty-title"
      className="landing-section-alt scroll-mt-14 border-b border-enterprise-border py-16"
    >
      <div className={mobileFrame}>
        <MobileSectionHead
          index={sectionIndex('sovereignty')}
          eyebrow={String(t('landing.sovereignty.eyebrow'))}
          title={String(t('landing.sovereignty.title'))}
          subtitle={String(t('landing.sovereignty.subtitle'))}
          titleId="sovereignty-title"
        />
      </div>

      <div
        ref={pillarsRef}
        className="mx-auto mt-10 max-w-[840px] divide-y divide-enterprise-border border-y border-enterprise-border sm:border-x"
      >
        {PILLARS.map((pillar, idx) => {
          const Icon = pillar.icon
          return (
            <motion.div
              key={pillar.key}
              initial={reduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.48, delay: idx * 0.04, ease: EASE_EDITORIAL }}
              className={`${pillar.ambient} border-l-2 ${pillar.borderTone} px-4 py-8 sm:px-6`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-xs text-enterprise-subtle">
                <span className="inline-flex items-center gap-2">
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${pillar.tone}`} aria-hidden="true" />
                  <span>{t(`landing.sovereignty.${pillar.kickerKey}`)}</span>
                </span>
                <span className="border border-enterprise-border bg-enterprise-bg/75 px-1.5 py-0.5 text-[10px] tabular-nums text-enterprise-subtle">
                  {`${pillar.code} · ${pillar.stamp}`}
                </span>
              </div>
              <div className={`mt-3 font-mono font-semibold tabular-nums ${pillar.sizeClass} ${pillar.tone}`}>
                {pillar.key === 'audit' ? (
                  <ScrambleMetric text={pillar.metric} trigger={pillarsInView ? 1 : 0} />
                ) : (
                  pillar.metric
                )}
              </div>
              <SovereigntyMotif kind={pillar.key} />
              <h3 className="mt-4 font-serif text-lg font-semibold leading-snug text-enterprise-text">
                {t(`landing.sovereignty.${pillar.titleKey}`)}
              </h3>
              <p className="mt-1.5 max-w-[44ch] font-sans text-sm leading-6 text-enterprise-muted">
                {String(t(`landing.sovereignty.${pillar.descKey}`)).replace(/\n/g, ' ')}
              </p>
            </motion.div>
          )
        })}
      </div>

      <div className="mt-12">
        <div className={`${mobileWideFrame} flex items-end justify-between gap-3`}>
          <div className="min-w-0">
            <h3 className="font-serif text-xl font-bold tracking-tight text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="mt-1 font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-enterprise-subtle">
            {t('landing.mobile.swipeHint')}
          </span>
        </div>

        <div
          ref={scrollerRef}
          onScroll={onSnapScroll}
          className="ldg-m-snap mx-auto mt-5 max-w-[840px] pb-1"
        >
          {DELIVERABLE_ARTIFACTS.map((item, idx) => {
            const Icon = ARTIFACT_ICONS[idx] ?? FileSpreadsheet
            return (
              <div
                key={item.fileKey}
                className="ldg-m-slab flex w-[76vw] max-w-[288px] shrink-0 snap-start flex-col justify-between gap-4 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                      <span className="font-sans text-sm font-semibold text-enterprise-text">
                        {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                      </span>
                    </span>
                    <span className="font-mono text-xs tabular-nums text-enterprise-subtle">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="mt-4 break-all border-b border-enterprise-indigo/40 pb-2.5 font-mono text-xs font-semibold text-enterprise-indigo">
                    {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                  </div>
                </div>
                <div className="space-y-3">
                  <p className="font-sans text-xs leading-5 text-enterprise-muted">
                    {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                  </p>
                  <div className="flex items-center gap-1.5 border-t border-enterprise-border/70 pt-2.5 font-mono text-[10px] text-enterprise-subtle">
                    <span aria-hidden="true" className="h-1.5 w-1.5 bg-enterprise-success/80" />
                    <span>{t('landing.mobile.artifactVerified')}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className={`${mobileWideFrame} mt-3 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-1.5">
            {DELIVERABLE_ARTIFACTS.map((item, idx) => (
              <button
                key={item.fileKey}
                type="button"
                onClick={() => scrollToArtifact(idx)}
                aria-label={String(t('landing.mobile.slideIndex', { current: idx + 1, total: DELIVERABLE_ARTIFACTS.length }))}
                aria-pressed={idx === activeArtifact}
                className="inline-flex h-7 items-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1 transition-all duration-base ${
                    idx === activeArtifact ? 'w-6 bg-enterprise-indigo' : 'w-2.5 bg-enterprise-border-strong'
                  }`}
                />
              </button>
            ))}
          </div>
          <span className="font-mono text-xs tabular-nums text-enterprise-subtle">
            {`${String(activeArtifact + 1).padStart(2, '0')} / ${String(DELIVERABLE_ARTIFACTS.length).padStart(2, '0')}`}
          </span>
        </div>
      </div>
    </section>
  )
}
