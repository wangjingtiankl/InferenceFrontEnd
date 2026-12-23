import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'

export function SovereigntyMotif({ kind }: { kind: 'boundary' | 'ownership' | 'audit' }) {
  const { t } = useTranslation()

  if (kind === 'boundary') {
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex h-8 items-center gap-2.5 border-y border-enterprise-border/70"
      >
        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-medium text-enterprise-success">
          <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-success ldg-breathe" />
          <span>{t('landing.sovereignty.motif.ram')}</span>
        </span>
        <svg viewBox="0 0 80 16" className="h-4 min-w-[40px] flex-1 overflow-visible" fill="none">
          <line x1={0} y1={8} x2={34} y2={8} stroke="var(--ldg-stroke-mid)" strokeWidth={1.1} />
          <line x1={46} y1={8} x2={80} y2={8} stroke="var(--enterprise-danger)" strokeOpacity={0.35} strokeWidth={1.1} strokeDasharray="2 3" />
          <circle cx={28} cy={8} r={2} fill="var(--ldg-mint-b)" className="ldg-h-probe" />
          <path d="M 37.5 5.5 L 42.5 10.5 M 42.5 5.5 L 37.5 10.5" stroke="var(--enterprise-danger)" strokeOpacity={0.85} strokeWidth={1.3} strokeLinecap="round" />
        </svg>
        <span className="shrink-0 font-mono text-[11px] text-enterprise-subtle line-through decoration-enterprise-danger/65">
          {t('landing.sovereignty.motif.disk')}
        </span>
      </div>
    )
  }

  if (kind === 'ownership') {
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex h-8 items-center gap-2.5 border-y border-enterprise-border/70"
      >
        <span className="shrink-0 font-mono text-[11px] font-medium text-enterprise-indigo">
          {t('landing.sovereignty.motif.lora')}
        </span>
        <svg viewBox="0 0 80 16" className="h-4 min-w-[40px] flex-1 overflow-visible" fill="none">
          <line x1={0} y1={8} x2={75} y2={8} stroke="var(--ldg-stroke-mid)" strokeWidth={1.1} />
          <line x1={0} y1={8} x2={75} y2={8} pathLength={100} stroke="var(--ldg-indigo-b)" strokeWidth={1.6} className="ldg-comet-slow" />
          <path d="M 71.5 5 L 76.5 8 L 71.5 11" stroke="var(--ldg-indigo-b)" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-enterprise-text">
          <span>{t('landing.sovereignty.motif.selfVllm')}</span>
          <Check className="h-3 w-3 shrink-0 text-enterprise-success" />
        </span>
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className="mt-4 flex h-8 items-center gap-2.5 border-y border-enterprise-border/70"
    >
      <span className="truncate font-sans text-[11px] text-enterprise-muted">
        {`${t('landing.sovereignty.motif.release')} · ${t('landing.sovereignty.motif.eval')} · ${t('landing.sovereignty.motif.bill')}`}
      </span>
      <svg viewBox="0 0 36 16" className="h-4 min-w-[20px] flex-1 overflow-visible" fill="none">
        <line x1={0} y1={8} x2={32} y2={8} stroke="var(--ldg-stroke-mid)" strokeWidth={1.1} />
        <line x1={0} y1={8} x2={32} y2={8} pathLength={100} stroke="var(--ldg-indigo-b)" strokeWidth={1.5} className="ldg-comet-slow ldg-comet-delay" />
        <path d="M 28.5 5 L 33.5 8 L 28.5 11" stroke="var(--ldg-indigo-b)" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-enterprise-indigo">
        <span>9f4c…a81e</span>
        <Check className="h-3 w-3 shrink-0 text-enterprise-success" />
      </span>
    </div>
  )
}
