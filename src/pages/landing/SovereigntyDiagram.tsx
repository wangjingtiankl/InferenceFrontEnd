import { useTranslation } from 'react-i18next'
import {
  Ban,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  Layers,
  Lock,
  MessageSquareText,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react'

function ZeroRetentionVisual() {
  const { t } = useTranslation()

  return (
    <div className="relative z-10 flex w-full items-center gap-1.5" aria-hidden="true">
      <div className="flex w-[92px] shrink-0 flex-col items-start gap-1.5 border border-enterprise-indigo/40 bg-enterprise-surface px-2.5 py-2.5">
        <MessageSquareText className="h-3.5 w-3.5 text-enterprise-indigo" />
        <div className="font-sans text-xs font-semibold leading-tight text-enterprise-text">
          {t('landing.sovereignty.diagram.promptReply')}
        </div>
        <span className="font-mono text-[10px] leading-none text-enterprise-indigo">
          {t('landing.sovereignty.diagram.ramOnly')}
        </span>
      </div>

      <svg viewBox="0 0 36 108" className="h-[108px] w-7 shrink-0" fill="none">
        <path
          d="M 0 54 C 12 54, 14 26, 35 26"
          stroke="var(--enterprise-danger)"
          strokeOpacity={0.45}
          strokeWidth={1.4}
          strokeDasharray="3 3"
        />
        <g transform="translate(17, 34)">
          <circle cx={0} cy={0} r={7.5} fill="var(--ldg-surface-deep)" stroke="var(--enterprise-danger)" strokeOpacity={0.75} strokeWidth={1.2} />
          <path d="M -2.8 -2.8 L 2.8 2.8 M 2.8 -2.8 L -2.8 2.8" stroke="var(--enterprise-danger)" strokeWidth={1.5} strokeLinecap="round" />
        </g>

        <path
          d="M 0 54 C 12 54, 14 82, 33 82"
          stroke="var(--ldg-stroke-soft)"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <path
          d="M 0 54 C 12 54, 14 82, 33 82"
          stroke="var(--ldg-mint-b)"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
        <path
          d="M 0 54 C 12 54, 14 82, 33 82"
          pathLength={100}
          stroke="var(--ldg-mint-c)"
          strokeWidth={2.2}
          className="ldg-comet"
        />
        <path
          d="M 28.5 78.5 L 33.5 82 L 28.5 85.5"
          stroke="var(--ldg-mint-b)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="border border-enterprise-danger/35 bg-enterprise-danger/10 px-2.5 py-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-sans text-xs font-medium text-enterprise-muted line-through decoration-enterprise-danger/70">
              <Ban className="h-3.5 w-3.5 shrink-0 text-enterprise-danger" />
              <span className="truncate">{t('landing.sovereignty.diagram.diskTraining')}</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-enterprise-danger">
              {t('landing.sovereignty.diagram.blockedZero')}
            </span>
          </div>
          <div className="mt-0.5 pl-5 font-mono text-[10px] text-enterprise-danger/90">
            {t('landing.sovereignty.diagram.blockedTag')}
          </div>
        </div>

        <div className="border border-enterprise-success/40 bg-enterprise-success/10 px-2.5 py-2">
          <div className="flex items-center gap-1.5 font-sans text-xs font-semibold text-enterprise-text">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-enterprise-success" />
            <span className="truncate">{t('landing.sovereignty.diagram.meteringOnly')}</span>
          </div>
          <div className="mt-0.5 truncate pl-5 font-mono text-[10px] tabular-nums text-enterprise-success">
            {t('landing.sovereignty.diagram.meteringMeta')}
          </div>
        </div>
      </div>
    </div>
  )
}

function AdapterOwnershipVisual() {
  const { t } = useTranslation()

  return (
    <div className="relative z-10 flex w-full items-center gap-2" aria-hidden="true">
      <div className="min-w-0 flex-[1.2] border border-enterprise-indigo/45 bg-enterprise-surface p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 border border-enterprise-indigo/35 bg-enterprise-indigo/10 px-1.5 py-0.5 font-sans text-[10px] font-medium text-enterprise-indigo">
            <Lock className="h-2.5 w-2.5 shrink-0" />
            <span>{t('landing.sovereignty.diagram.orgOwned')}</span>
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-1.5">
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" />
          <span className="truncate font-mono text-[11px] font-semibold text-enterprise-text">
            adapter.safetensors
          </span>
        </div>
        <div className="mt-1 truncate font-mono text-[10px] text-enterprise-subtle">
          {t('landing.sovereignty.diagram.rawFileMeta')}
        </div>
      </div>

      <div className="flex w-9 shrink-0 flex-col items-center gap-1">
        <Download className="h-3.5 w-3.5 text-enterprise-success" />
        <svg viewBox="0 0 36 12" className="h-3 w-9" fill="none">
          <line x1={2} y1={6} x2={32} y2={6} stroke="var(--ldg-stroke-soft)" strokeWidth={2.4} strokeLinecap="round" />
          <line x1={2} y1={6} x2={32} y2={6} stroke="var(--ldg-mint-b)" strokeWidth={1.4} strokeLinecap="round" />
          <line x1={2} y1={6} x2={32} y2={6} pathLength={100} stroke="var(--ldg-mint-c)" strokeWidth={2.2} className="ldg-comet" />
          <path d="M 28 2.5 L 33 6 L 28 9.5" stroke="var(--ldg-mint-b)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="font-mono text-[10px] font-medium text-enterprise-success">
          {t('landing.sovereignty.diagram.exportAnytime')}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-1.5 border border-enterprise-border bg-enterprise-surface px-2 py-1.5">
          <Server className="h-3.5 w-3.5 shrink-0 text-enterprise-muted" />
          <span className="truncate font-sans text-xs font-medium text-enterprise-text">
            {t('landing.sovereignty.diagram.yourServers')}
          </span>
        </div>
        <div className="flex items-center gap-1.5 border border-enterprise-border bg-enterprise-surface px-2 py-1.5">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-enterprise-muted" />
          <span className="truncate font-mono text-[11px] font-medium text-enterprise-text">
            {t('landing.sovereignty.diagram.localRuntime')}
          </span>
        </div>
        <div className="text-right font-mono text-[10px] font-medium text-enterprise-success">
          {t('landing.sovereignty.diagram.noLockIn')}
        </div>
      </div>
    </div>
  )
}

function UpstreamAuditVisual() {
  const { t } = useTranslation()

  return (
    <div className="relative z-10 flex w-full flex-col gap-3" aria-hidden="true">
      <div className="flex items-center gap-2">
        <div className="flex shrink-0 items-center gap-1.5 border border-enterprise-border bg-enterprise-surface px-2.5 py-1.5">
          <Layers className="h-3.5 w-3.5 shrink-0 text-enterprise-subtle" />
          <span className="font-mono text-[11px] font-medium text-enterprise-text">
            {t('landing.sovereignty.diagram.upstreamSource')}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
          <span className="truncate font-sans text-[10px] font-medium text-enterprise-muted">
            {t('landing.sovereignty.diagram.readOnlyPull')}
          </span>
          <svg viewBox="0 0 64 10" className="h-2.5 w-full" fill="none" preserveAspectRatio="none">
            <line x1={2} y1={5} x2={58} y2={5} stroke="var(--ldg-stroke-mid)" strokeWidth={1.2} strokeDasharray="3 3" />
            <line x1={2} y1={5} x2={58} y2={5} pathLength={100} stroke="var(--ldg-indigo-b)" strokeWidth={2} className="ldg-comet-slow" />
            <path d="M 54 2 L 60 5 L 54 8" stroke="var(--ldg-indigo-b)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="truncate font-mono text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.diagram.noCopy')}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 border border-enterprise-indigo/35 bg-enterprise-surface px-2.5 py-1.5">
          <Cpu className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" />
          <span className="font-sans text-[11px] font-medium text-enterprise-text">
            {t('landing.sovereignty.diagram.runtimeMem')}
          </span>
        </div>
      </div>

      <div className="border border-enterprise-border bg-enterprise-surface/90 px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold text-enterprise-text">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-enterprise-success" />
            <span>{t('landing.sovereignty.diagram.auditChainTitle')}</span>
          </span>
          <span className="font-mono text-[10px] font-medium text-enterprise-success">sha256 ✓</span>
        </div>

        <div className="mt-2 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1">
          <div className="border border-enterprise-border bg-enterprise-bg px-1.5 py-1 text-center">
            <div className="truncate font-sans text-[11px] font-medium text-enterprise-text">
              {t('landing.sovereignty.diagram.chainVersion')}
            </div>
          </div>
          <span className="font-mono text-[11px] text-enterprise-indigo">→</span>
          <div className="border border-enterprise-border bg-enterprise-bg px-1.5 py-1 text-center">
            <div className="truncate font-sans text-[11px] font-medium text-enterprise-text">
              {t('landing.sovereignty.diagram.chainEval')}
            </div>
          </div>
          <span className="font-mono text-[11px] text-enterprise-indigo">→</span>
          <div className="border border-enterprise-border bg-enterprise-bg px-1.5 py-1 text-center">
            <div className="truncate font-sans text-[11px] font-medium text-enterprise-text">
              {t('landing.sovereignty.diagram.chainBill')}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SovereigntyDiagram() {
  const { t } = useTranslation()

  const cards = [
    {
      key: 'boundary',
      title: String(t('landing.sovereignty.pillarBoundaryTitle')),
      desc: String(t('landing.sovereignty.boundary')).replace(/\n/g, ' '),
      glow: 'ldg-stage-glow-mint',
      visual: <ZeroRetentionVisual />,
    },
    {
      key: 'ownership',
      title: String(t('landing.sovereignty.pillarOwnershipTitle')),
      desc: String(t('landing.sovereignty.retrieval')),
      glow: 'ldg-stage-glow-indigo',
      visual: <AdapterOwnershipVisual />,
    },
    {
      key: 'audit',
      title: String(t('landing.sovereignty.pillarAuditTitle')),
      desc: String(t('landing.sovereignty.noStore')),
      glow: '',
      visual: <UpstreamAuditVisual />,
    },
  ]

  return (
    <div
      role="region"
      aria-label={String(t('landing.sovereignty.diagram.aria'))}
      className="landing-panel mt-8 grid divide-y divide-enterprise-border border border-enterprise-border bg-enterprise-surface lg:grid-cols-3 lg:divide-x lg:divide-y-0"
    >
      {cards.map((card) => (
        <div key={card.key} className="flex min-w-0 flex-col">
          <div className={`ldg-stage ${card.glow} flex min-h-[172px] items-center justify-center border-b border-enterprise-border px-4 py-4`}>
            {card.visual}
          </div>
          <div className="p-5">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text sm:text-base">
              {card.title}
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-enterprise-muted sm:text-sm sm:leading-6">
              {card.desc}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
