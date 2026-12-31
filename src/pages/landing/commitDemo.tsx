import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { ScanSearch } from 'lucide-react'
import { prefersReducedMotion } from '@/lib/motion'
import { SpotlightFrame } from './fx/primitives'
import { segmentedBtn, segmentedBtnActive, segmentedTrack } from './shared'

type DemoMessage = { from: string; text: string }
type DemoField = { k: string; v: string }
type DemoSample = {
  title: string
  messages: DemoMessage[]
  decisive: number
  final: string
  basis: string
  logistics: string
  fields: DemoField[]
}

export function CommitmentDemo() {
  const { t } = useTranslation()
  const reduced = prefersReducedMotion()
  const [sampleIdx, setSampleIdx] = useState(0)
  const [identified, setIdentified] = useState(false)
  const raw = t('landing.commitDemo.samples', { returnObjects: true })
  const samples = Array.isArray(raw) ? (raw as DemoSample[]) : []
  const sample = samples[sampleIdx] ?? samples[0]
  if (!sample) return null

  const selectSample = (idx: number) => {
    setSampleIdx(idx)
    setIdentified(false)
  }

  return (
    <SpotlightFrame className="landing-panel mt-14 border border-enterprise-border bg-enterprise-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-5 py-3 sm:px-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-mono text-xs font-medium text-enterprise-indigo">
            {t('landing.commitDemo.badge')}
          </span>
          <h3 className="font-sans text-sm font-semibold text-enterprise-text">
            {t('landing.commitDemo.title')}
          </h3>
        </div>
        <div className={`${segmentedTrack} flex-wrap`} role="group" aria-label={String(t('landing.commitDemo.sampleLabel'))}>
          {samples.map((s, idx) => {
            const selected = idx === sampleIdx
            return (
              <button
                key={s.title}
                type="button"
                aria-pressed={selected}
                onClick={() => selectSample(idx)}
                className={`${selected ? segmentedBtnActive : segmentedBtn} whitespace-nowrap`}
              >
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="ml-1.5">{s.title}</span>
              </button>
            )
          })}
        </div>
      </div>

      <motion.div
        key={sampleIdx}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="grid gap-6 px-5 py-6 sm:px-6 lg:grid-cols-12 lg:gap-8"
      >
        <div className="min-w-0 lg:col-span-7">
          <p className="font-serif text-base font-semibold leading-snug text-enterprise-text">
            {t('landing.commitDemo.subtitle')}
          </p>
          <div className="mt-4 space-y-2.5">
            {sample.messages.map((msg, idx) => {
              const decisive = identified && idx === sample.decisive
              const buyer = msg.from === 'buyer'
              return (
                <div key={`${msg.from}-${idx}`} className={`flex ${buyer ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 ${
                      decisive
                        ? 'border border-enterprise-indigo bg-enterprise-indigo/[0.06]'
                        : buyer
                          ? 'border border-enterprise-border bg-enterprise-raised/60'
                          : 'border border-enterprise-border bg-enterprise-bg'
                    }`}
                  >
                    <p className="font-mono text-[11px] font-medium text-enterprise-subtle">
                      {buyer ? t('landing.commitDemo.buyer') : t('landing.commitDemo.seller')}
                      {decisive ? <span className="ml-2 text-enterprise-indigo">{t('landing.commitDemo.decisiveTag')}</span> : null}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-enterprise-text">{msg.text}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => setIdentified(true)}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-none bg-enterprise-indigo px-5 text-sm font-semibold text-enterprise-on-accent transition-opacity duration-fast hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          >
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            {t('landing.commitDemo.runButton')}
          </button>
        </div>

        <div className="min-w-0 lg:col-span-5">
          {identified ? (
            <div className="space-y-4 border border-enterprise-border bg-enterprise-bg p-4" role="status">
              <div>
                <p className="font-mono text-[11px] font-medium text-enterprise-subtle">{t('landing.commitDemo.finalLabel')}</p>
                <p className="mt-1 font-serif text-xl font-semibold leading-snug text-enterprise-text">{sample.final}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium text-enterprise-subtle">{t('landing.commitDemo.basisLabel')}</p>
                <p className="mt-1 text-sm leading-6 text-enterprise-muted">{sample.basis}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium text-enterprise-subtle">{t('landing.commitDemo.logisticsLabel')}</p>
                <p className="mt-1 font-mono text-xs leading-5 text-enterprise-text">{sample.logistics}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] font-medium text-enterprise-subtle">{t('landing.commitDemo.fieldsLabel')}</p>
                <dl className="mt-1.5 space-y-1.5">
                  {sample.fields.map((f) => (
                    <div key={f.k} className="flex items-baseline justify-between gap-3 text-sm">
                      <dt className="text-enterprise-muted">{f.k}</dt>
                      <dd className="font-medium text-enterprise-text">{f.v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-32 items-center border border-dashed border-enterprise-border-strong bg-enterprise-bg px-4 py-6">
              <p className="text-sm leading-6 text-enterprise-muted">{t('landing.commitDemo.waiting')}</p>
            </div>
          )}
        </div>
      </motion.div>

      <div className="border-t border-enterprise-border bg-enterprise-bg px-5 py-2.5 sm:px-6">
        <p className="text-xs text-enterprise-subtle">{t('landing.commitDemo.note')}</p>
      </div>
    </SpotlightFrame>
  )
}
