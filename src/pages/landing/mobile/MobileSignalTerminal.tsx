import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Play, RotateCw, ShieldCheck } from 'lucide-react'
import { motion } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL, RollingNumber, ScrambleMetric, SPRING_SNAPPY } from '../fx/primitives'
import { mobileFrame } from './MobilePrimitives'
import type { Industry } from '../trial'

type ProtocolMode = 'openai' | 'anthropic'
type TracePhase = 'idle' | 'sending' | 'gate' | 'streaming' | 'done'

const PROTOCOLS: ReadonlyArray<{
  id: ProtocolMode
  label: string
  method: string
  endpoint: string
  payload: ReadonlyArray<string>
  streamLines: ReadonlyArray<string>
  tokens: number
  latencyMs: number
  digests: ReadonlyArray<string>
}> = [
  {
    id: 'openai',
    label: 'OpenAI',
    method: 'POST',
    endpoint: '/api/v1/chat/completions',
    payload: [
      'model: "qwen2.5-14b-lora-v2"',
      'stream: true, temperature: 0.2',
    ],
    streamLines: [
      'data: {"delta":{"role":"assistant","content":"…"}}',
      'data: [DONE]  ·  usage: metering only',
    ],
    tokens: 218,
    latencyMs: 342,
    digests: ['9f4c…a81e', '4a91…e30c'],
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    method: 'POST',
    endpoint: '/api/v1/messages',
    payload: [
      'model: "qwen2.5-14b-lora-v2"',
      'stream: true, max_tokens: 1024',
    ],
    streamLines: [
      'event: content_block_delta',
      'event: message_stop  ·  usage: metering only',
    ],
    tokens: 264,
    latencyMs: 318,
    digests: ['7b2e…d40a', 'c518…f29d'],
  },
]

export function MobileSignalTerminal({ industry, onWatchDemo }: { industry: Industry; onWatchDemo: () => void }) {
  const { t } = useTranslation()
  const [proto, setProto] = useState<ProtocolMode>('openai')
  const [phase, setPhase] = useState<TracePhase>('done')
  const [runCount, setRunCount] = useState(0)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const timersRef = useRef<number[]>([])
  const autoPlayedRef = useRef(false)
  const reduced = prefersReducedMotion()
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)
  const active = PROTOCOLS.find((p) => p.id === proto) ?? PROTOCOLS[0]!

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }, [])

  const runTrace = useCallback(() => {
    clearTimers()
    setRunCount((c) => c + 1)
    if (reduced || isJsdom) {
      setPhase('done')
      return
    }
    setPhase('sending')
    timersRef.current = [
      window.setTimeout(() => setPhase('gate'), 360),
      window.setTimeout(() => setPhase('streaming'), 820),
      window.setTimeout(() => setPhase('done'), 1450),
    ]
  }, [clearTimers, isJsdom, reduced])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  useEffect(() => {
    if (reduced || isJsdom || autoPlayedRef.current) return
    const el = hostRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !autoPlayedRef.current) {
          autoPlayedRef.current = true
          runTrace()
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [isJsdom, reduced, runTrace])

  const onSelectProto = (next: ProtocolMode) => {
    setProto(next)
    runTrace()
  }

  const isRunning = phase === 'sending' || phase === 'gate' || phase === 'streaming'
  const gateHot = phase === 'gate' || phase === 'streaming'
  const showStreamFirst = phase === 'streaming' || phase === 'done'
  const showStreamDone = phase === 'done'
  const phaseStep = phase === 'sending' ? 0 : phase === 'gate' ? 1 : 2
  const digest = active.digests[runCount % active.digests.length] ?? active.digests[0]!
  const liveTokens = active.tokens + (runCount % 3) * 14
  const liveMs = active.latencyMs - (runCount % 3) * 11

  return (
    <section
      aria-label={String(t('landing.mobile.terminalLabel'))}
      className="relative isolate border-b border-enterprise-border bg-enterprise-bg py-12"
    >
      <div className={`${mobileFrame} pb-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-enterprise-muted">
            <img
              src="/media/logos/modelscope-color.svg"
              alt=""
              aria-hidden="true"
              width={15}
              height={15}
              className="h-[15px] w-[15px] shrink-0 object-contain"
            />
            <span>ModelScope</span>
            <ArrowRight className="h-3 w-3 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <span className="font-medium text-enterprise-indigo">{t('landing.mobile.bridgeApi')}</span>
          </div>
          <span className="font-mono text-xs tabular-nums text-enterprise-subtle">
            {t('landing.trial.synthetic')}
          </span>
        </div>
      </div>

      <div ref={hostRef} className="mx-auto w-full max-w-[680px]">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.56, ease: EASE_EDITORIAL }}
          className="ldg-m-terminal sm:border-x sm:border-enterprise-border"
        >
          <div className="flex items-center justify-between gap-2 border-b border-enterprise-border px-4 py-2.5 sm:px-5">
            <div role="tablist" aria-label={String(t('landing.mobile.terminalLabel'))} className="flex shrink-0 items-center gap-4">
              {PROTOCOLS.map((item) => {
                const selected = item.id === proto
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onSelectProto(item.id)}
                    className={`relative min-h-8 whitespace-nowrap py-1 font-mono text-xs transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                      selected ? 'font-semibold text-enterprise-text' : 'text-enterprise-subtle'
                    }`}
                  >
                    <span>{item.label}</span>
                    {selected ? (
                      <motion.span
                        layoutId="mobile-terminal-proto"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[11px] h-[2px] bg-enterprise-indigo"
                      />
                    ) : null}
                  </button>
                )
              })}
            </div>
            <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-xs font-semibold tabular-nums">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 ${isRunning ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-success ldg-breathe'}`}
              />
              <span className={isRunning ? 'text-enterprise-indigo' : 'text-enterprise-success'}>
                {isRunning ? t('landing.mobile.terminalRunning') : '200 OK'}
              </span>
            </span>
          </div>

          <div
            aria-hidden="true"
            className="grid grid-cols-3 border-b border-enterprise-border/75 bg-enterprise-bg/45 font-mono text-[10px]"
          >
            {([
              { num: '01', key: 'terminalPhaseReq', tone: 'indigo' },
              { num: '02', key: 'terminalPhaseGate', tone: 'mint' },
              { num: '03', key: 'terminalPhaseOut', tone: 'indigo' },
            ] as const).map((node, idx) => {
              const reached = idx <= phaseStep
              const current = isRunning && idx === phaseStep
              return (
                <div
                  key={node.num}
                  className={`flex items-center justify-center gap-1.5 py-2 transition-colors duration-fast ${
                    idx > 0 ? 'border-l border-enterprise-border/60' : ''
                  } ${
                    current
                      ? node.tone === 'mint'
                        ? 'bg-enterprise-success/10 font-semibold text-enterprise-success'
                        : 'bg-enterprise-indigo/10 font-semibold text-enterprise-indigo'
                      : reached
                        ? 'text-enterprise-muted'
                        : 'text-enterprise-dim'
                  }`}
                >
                  <span className="tabular-nums opacity-75">{node.num}</span>
                  <span>{t(`landing.mobile.${node.key}`)}</span>
                </div>
              )
            })}
          </div>

          <div className={`px-4 py-4 font-mono text-xs leading-6 sm:px-5 ${phase === 'sending' ? 'ldg-m-terminal-scan' : ''}`}>
            <motion.div
              key={active.id}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              className="space-y-1"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-enterprise-indigo/40 bg-enterprise-indigo/10 px-1.5 py-0.5 text-[10px] font-semibold text-enterprise-indigo">
                  {active.method}
                </span>
                {' '}
                <span className="font-medium text-enterprise-text break-all">
                  {active.endpoint}
                </span>
              </div>
              <div className="pl-3 break-words">{t(`landing.trial.${industry}.sample`)}</div>
              {active.payload.map((line) => {
                const colonIdx = line.indexOf(':')
                const keyPart = colonIdx > 0 ? line.slice(0, colonIdx + 1) : ''
                const valPart = colonIdx > 0 ? line.slice(colonIdx + 1) : line
                return (
                  <div key={line} className="pl-3 break-words">
                    {keyPart ? <span className="text-enterprise-subtle">{keyPart}</span> : null}
                    <span className="text-enterprise-muted">{valPart}</span>
                  </div>
                )
              })}
            </motion.div>
          </div>

          <div
            data-gate-hot={gateHot ? 'true' : 'false'}
            className={`ldg-m-gate flex items-center justify-between gap-2 px-4 py-2.5 transition-shadow duration-base sm:px-5 ${
              gateHot ? 'ldg-m-gate-hot' : ''
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-2 font-mono text-xs font-semibold text-enterprise-success">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('landing.hero.closedLoop.gateFront')}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
              {gateHot ? (
                <span className="border border-enterprise-success/45 bg-enterprise-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-enterprise-success">
                  {t('landing.mobile.terminalGateDrop')}
                </span>
              ) : null}
              <span className="font-semibold text-enterprise-text">0 B → DISK</span>
            </span>
          </div>

          <div className="space-y-3 px-4 py-4 font-mono text-xs sm:px-5">
            <div className="space-y-1.5 border-l-2 border-enterprise-indigo/50 pl-3 text-[11px] leading-5">
              <div>{t('landing.trial.expected')} · {t(`landing.trial.${industry}.target`)}</div>
              {active.streamLines.map((line, i) => {
                const lit = i === 0 ? showStreamFirst : showStreamDone
                return (
                  <motion.div
                    key={`${active.id}-${runCount}-${i}`}
                    initial={reduced ? false : { opacity: 0.25, x: -4 }}
                    animate={{ opacity: lit ? 1 : 0.3, x: lit ? 0 : -2 }}
                    transition={{ duration: 0.24, delay: i * 0.08, ease: EASE_EDITORIAL }}
                    className={`break-words ${i === 0 ? 'text-enterprise-text' : 'text-enterprise-subtle'}`}
                  >
                    {line}
                    {isRunning && i === 0 ? <span aria-hidden="true" className="landing-cursor ml-1 text-enterprise-indigo">▍</span> : null}
                  </motion.div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-enterprise-muted">
              <span>{t('landing.hero.closedLoop.onlineOnly')}</span>
              <span className="inline-flex items-center gap-2 tabular-nums text-enterprise-text">
                <span>
                  <RollingNumber value={liveTokens} format={(n) => `${Math.round(n)} tok`} />
                </span>
                <span className="text-enterprise-dim">·</span>
                <span>
                  <RollingNumber value={liveMs} format={(n) => `${Math.round(n)} ms`} />
                </span>
                <span className="text-enterprise-dim">·</span>
                <span className="text-enterprise-success">err 0</span>
              </span>
            </div>

            <div className="h-[2px] w-full overflow-hidden bg-enterprise-border">
              <div className={`landing-data-bar h-full w-full ${phase === 'streaming' ? 'ldg-m-data-bar-fast' : ''}`} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-enterprise-subtle">
              <div className="min-w-0 space-y-0.5">
                <div className="tabular-nums">
                  {'sha256: '}
                  <ScrambleMetric text={digest} trigger={runCount} className="text-enterprise-text" />
                </div>
                <div className="text-[11px] text-enterprise-indigo">
                  {phase === 'done' ? t('landing.mobile.terminalTracePass') : t('landing.hero.closedLoop.gateBack')}
                </div>
              </div>
              <button
                type="button"
                onClick={runTrace}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border border-enterprise-border-strong bg-enterprise-bg/85 px-3 py-1.5 font-mono text-[11px] font-medium text-enterprise-text transition-all duration-fast hover:border-enterprise-indigo/70 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <RotateCw
                  className={`h-3 w-3 shrink-0 text-enterprise-indigo ${isRunning ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{t('landing.mobile.terminalReplay')}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="mt-5 flex flex-col items-center gap-1 px-4 text-center">
        <button
          type="button"
          onClick={onWatchDemo}
          className="inline-flex min-h-11 items-center gap-2 font-sans text-xs font-medium text-enterprise-text underline decoration-enterprise-dim underline-offset-4 transition-colors duration-fast hover:text-enterprise-indigo active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          <Play className="h-3.5 w-3.5 fill-current text-enterprise-indigo" aria-hidden="true" />
          <span>{t('landing.mobile.terminalWatchReal')}</span>
        </button>
        <p className="font-mono text-xs text-enterprise-subtle">{t('landing.mobile.demoMeta')}</p>
      </div>
    </section>
  )
}
