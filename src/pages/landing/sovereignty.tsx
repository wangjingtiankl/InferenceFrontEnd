import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Code2, Copy, Eye, FileSpreadsheet } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import {
  ARTIFACT_ICONS,
  ArtifactReceiptView,
  getArtifactPayloads,
  LightCodeBlock,
} from './ArtifactReceipts'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { SovereigntyDiagram } from './SovereigntyDiagram'
import { landingFrame, landingSectionAlt, segmentedBtnSm, segmentedBtnSmActive, segmentedTrack } from './shared'

export function SovereigntySection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const payloads = getArtifactPayloads(locale)
  const [activeIndex, setActiveIndex] = useState(0)
  const [viewMode, setViewMode] = useState<'receipt' | 'raw'>('receipt')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const activeItem = DELIVERABLE_ARTIFACTS[activeIndex] ?? DELIVERABLE_ARTIFACTS[0]!
  const activePayload = payloads[activeIndex] ?? payloads[0]!
  const isCopied = copiedIndex === activeIndex

  const selectIndex = (idx: number) => {
    setActiveIndex(idx)
    setCopiedIndex(null)
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const last = DELIVERABLE_ARTIFACTS.length - 1
    let next: number | null = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = idx === last ? 0 : idx + 1
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = idx === 0 ? last : idx - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    selectIndex(next)
    tabRefs.current[next]?.focus()
  }

  const onCopySample = async () => {
    if (await copyText(activePayload.raw)) {
      setCopiedIndex(activeIndex)
      window.setTimeout(() => setCopiedIndex((prev) => (prev === activeIndex ? null : prev)), 1600)
    }
  }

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

        <SovereigntyDiagram activeIndex={activeIndex} onSelect={selectIndex} />

        <div className="landing-panel mt-6 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.sovereignty.artifacts.title')}
              </h3>
              <p className="font-sans text-xs leading-5 text-enterprise-subtle">
                {t('landing.sovereignty.artifacts.subtitle')}
              </p>
            </div>
            <div className="inline-flex max-w-full items-center gap-2 border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-[11px]">
              <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-success" aria-hidden="true" />
              <span className="shrink-0 font-sans text-[10px] font-medium text-enterprise-subtle">
                {t('landing.sovereignty.artifacts.lineageLabel')}
              </span>
              <span aria-hidden="true" className="text-enterprise-dim">·</span>
              <span className="truncate text-enterprise-text">contract-risk-v2</span>
              <span aria-hidden="true" className="hidden text-enterprise-dim sm:inline">/</span>
              <span className="hidden shrink-0 text-enterprise-indigo sm:inline">ver_01JFC98H4P</span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12">
            <div
              role="tablist"
              aria-label={String(t('landing.sovereignty.artifacts.title'))}
              className="grid grid-cols-2 gap-px bg-enterprise-border lg:col-span-5 lg:grid-cols-1"
            >
              {DELIVERABLE_ARTIFACTS.map((item, idx) => {
                const isActive = activeIndex === idx
                const payload = payloads[idx] ?? payloads[0]!
                const ArtifactIcon = ARTIFACT_ICONS[idx] ?? FileSpreadsheet
                return (
                  <button
                    key={item.fileKey}
                    ref={(node) => {
                      tabRefs.current[idx] = node
                    }}
                    type="button"
                    role="tab"
                    id={`artifact-tab-${idx}`}
                    aria-selected={isActive}
                    aria-controls={`artifact-panel-${idx}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => selectIndex(idx)}
                    onKeyDown={(event) => onTabKeyDown(event, idx)}
                    className={`group relative flex min-w-0 flex-col justify-center gap-1.5 px-4 py-3.5 text-left transition-colors duration-fast focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo motion-reduce:transition-none sm:px-5 sm:py-4 ${
                      isActive ? 'bg-enterprise-raised' : 'bg-enterprise-surface hover:bg-enterprise-raised/50'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-enterprise-indigo lg:hidden" />
                        <span aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-[2px] bg-enterprise-indigo lg:block" />
                      </>
                    ) : null}

                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            isActive ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-subtle'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <ArtifactIcon
                          className={`h-3.5 w-3.5 shrink-0 transition-colors duration-fast ${
                            isActive ? 'text-enterprise-indigo' : 'text-enterprise-subtle group-hover:text-enterprise-muted'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-sans text-sm font-semibold text-enterprise-text">
                          {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                        </span>
                      </span>
                      <span
                        className={`hidden shrink-0 border px-1.5 py-0.5 font-mono text-[10px] leading-none tracking-wide sm:inline-block ${
                          isActive
                            ? 'border-enterprise-indigo/40 bg-enterprise-indigo/10 text-enterprise-indigo'
                            : 'border-enterprise-border bg-enterprise-bg text-enterprise-subtle'
                        }`}
                      >
                        {payload.format}
                      </span>
                    </div>

                    <div
                      className={`w-full truncate font-mono text-xs ${
                        isActive ? 'font-medium text-enterprise-indigo' : 'text-enterprise-muted'
                      }`}
                    >
                      {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                    </div>

                    <p className="hidden font-sans text-xs leading-5 text-enterprise-subtle lg:block">
                      {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                    </p>
                  </button>
                )
              })}
            </div>

            <div
              role="tabpanel"
              id={`artifact-panel-${activeIndex}`}
              aria-labelledby={`artifact-tab-${activeIndex}`}
              aria-label={String(t('landing.sovereignty.artifacts.sampleLabel'))}
              className="ldg-stage flex min-w-0 flex-col border-t border-enterprise-border lg:col-span-7 lg:border-l lg:border-t-0"
            >
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface/80 px-4 py-2.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 shrink-0 bg-enterprise-indigo" aria-hidden="true" />
                  <span className="shrink-0 font-mono text-xs font-medium text-enterprise-indigo">
                    {t(`landing.sovereignty.artifacts.${activeItem.roleKey}`)}
                  </span>
                  <span aria-hidden="true" className="text-enterprise-dim">/</span>
                  <span className="truncate font-mono text-xs text-enterprise-text">
                    {t(`landing.sovereignty.artifacts.${activeItem.fileKey}`)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className={segmentedTrack}>
                    <button
                      type="button"
                      aria-pressed={viewMode === 'receipt'}
                      onClick={() => setViewMode('receipt')}
                      className={`${viewMode === 'receipt' ? segmentedBtnSmActive : segmentedBtnSm} gap-1`}
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      <span>{t('landing.sovereignty.artifacts.viewReceipt')}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewMode === 'raw'}
                      onClick={() => setViewMode('raw')}
                      className={`${viewMode === 'raw' ? segmentedBtnSmActive : segmentedBtnSm} gap-1`}
                    >
                      <Code2 className="h-3 w-3" aria-hidden="true" />
                      <span>{t('landing.sovereignty.artifacts.viewRaw')}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onCopySample}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 border border-enterprise-border bg-enterprise-bg px-2.5 font-mono text-xs text-enterprise-muted transition-colors duration-fast hover:border-enterprise-border-strong hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {isCopied ? (
                      <Check className="h-3 w-3 text-enterprise-success" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    {isCopied ? t('common.copied') : t('common.copy')}
                  </button>
                </div>
              </div>

              <div className="relative z-10 border-b border-enterprise-border bg-enterprise-surface/60 px-4 py-2 font-sans text-xs leading-5 text-enterprise-muted lg:hidden">
                {t(`landing.sovereignty.artifacts.${activeItem.descKey}`)}
              </div>

              <div className="relative z-10 flex flex-1 flex-col justify-center p-5 sm:p-6 lg:min-h-[348px]">
                <div key={`${activeIndex}-${viewMode}`} className="motion-fade">
                  {viewMode === 'raw' ? (
                    <div className="border border-enterprise-border bg-enterprise-surface p-4">
                      <LightCodeBlock lines={activePayload.lines} />
                    </div>
                  ) : (
                    <ArtifactReceiptView index={activeIndex} />
                  )}
                </div>
              </div>

              <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-enterprise-border bg-enterprise-surface/80 px-4 py-2.5 font-mono text-[11px] text-enterprise-subtle sm:px-5">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-success" aria-hidden="true" />
                  <span className="truncate">{t(`landing.sovereignty.artifacts.${activePayload.metaKey}`)}</span>
                </span>
                <span className="shrink-0 font-medium text-enterprise-indigo">{activePayload.format}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
