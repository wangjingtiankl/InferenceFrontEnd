import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL } from '../fx/primitives'

export function MobileMechanismStage({
  activeStep,
  gateHot,
}: {
  activeStep: number
  gateHot: boolean
}) {
  const { t } = useTranslation()
  const reduced = prefersReducedMotion()
  const stepCode = String(activeStep + 1).padStart(2, '0')

  return (
    <div
      aria-hidden="true"
      className="ldg-m-stage-viewport ldg-m-dossier border border-enterprise-border-strong px-3.5 py-3 sm:px-4 sm:py-3.5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-enterprise-border/80 pb-2 font-mono text-[10px] tracking-wide">
        <span className="inline-flex shrink-0 items-center gap-2 text-enterprise-indigo">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 bg-enterprise-indigo landing-status-pulse" />
            <span className="font-semibold tabular-nums">{`STAGE ${stepCode}`}</span>
          </span>
          <span className="inline-flex items-center gap-0.5">
            {[0, 1, 2, 3].map((dot) => (
              <span
                key={dot}
                className={`h-1.5 w-1.5 transition-colors duration-fast ${
                  dot === activeStep
                    ? 'bg-enterprise-indigo'
                    : dot < activeStep
                      ? 'bg-enterprise-indigo/45'
                      : 'bg-enterprise-border-strong'
                }`}
              />
            ))}
          </span>
        </span>
        <span className="truncate text-enterprise-subtle">
          {activeStep === 0
            ? t('landing.mobile.stageImportMeta')
            : activeStep === 1
              ? t('landing.mobile.stageTrainMeta')
              : activeStep === 2
                ? t('landing.mobile.stageEvalMeta')
                : t('landing.mobile.stageDeployMeta')}
        </span>
      </div>

      <div className="ldg-m-stage-body relative mt-2.5 min-h-[60px] overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {activeStep === 0 ? (
            <motion.div
              key="stage-0"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="flex items-center justify-between gap-2 pt-1 font-mono text-xs"
            >
              <div className="min-w-0 flex-1 border border-enterprise-border bg-enterprise-bg/85 px-2.5 py-2">
                <div className="flex items-center gap-1.5 text-[10px] text-enterprise-subtle">
                  <img
                    src="/media/logos/modelscope-color.svg"
                    alt=""
                    width={12}
                    height={12}
                    className="h-3 w-3 shrink-0 object-contain"
                  />
                  <span>ModelScope</span>
                </div>
                <div className="mt-1 truncate text-[11px] font-semibold text-enterprise-text">
                  Qwen2.5-14B-Instruct
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-enterprise-indigo" />
              <div className="shrink-0 border border-enterprise-indigo/45 bg-enterprise-indigo/10 px-2.5 py-2 text-right">
                <div className="text-[10px] text-enterprise-indigo">READ-ONLY</div>
                <div className="mt-1 text-[11px] font-semibold tabular-nums text-enterprise-text">
                  0 B COPY
                </div>
              </div>
            </motion.div>
          ) : activeStep === 1 ? (
            <motion.div
              key="stage-1"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="space-y-2 pt-0.5 font-mono text-[11px]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-enterprise-muted">TRAIN · LORA</span>
                <span
                  className={`font-semibold tabular-nums ${
                    gateHot ? 'text-enterprise-indigo' : 'text-enterprise-subtle'
                  }`}
                >
                  adapter_model.safetensors
                </span>
              </div>
              <div className="ldg-m-ruler relative h-2.5 w-full bg-enterprise-border/60">
                <motion.div
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  style={{ width: '100%', transformOrigin: 'left' }}
                  className="ldg-bar-indigo ldg-bar-sheen absolute inset-y-0"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-enterprise-subtle">
                <span>private dataset</span>
                <span className="text-enterprise-indigo">new version</span>
              </div>
            </motion.div>
          ) : activeStep === 2 ? (
            <motion.div
              key="stage-2"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="space-y-2 pt-0.5 font-mono text-[11px]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-enterprise-muted">BASE 68.0% → LORA 89.3%</span>
                <span className="font-semibold tabular-nums text-enterprise-success">+21.3 pp</span>
              </div>
              <div className="ldg-m-ruler relative h-2.5 w-full bg-enterprise-border/60">
                <div className="absolute inset-y-0 left-0 w-[68%] bg-enterprise-dim/75" />
                <motion.div
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  style={{ left: '68%', width: '21.3%', transformOrigin: 'left' }}
                  className="ldg-bar-indigo ldg-bar-sheen absolute inset-y-0"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-enterprise-subtle">
                <span>adapter_model.safetensors</span>
                <span className="text-enterprise-indigo">eval-report.csv</span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="stage-3"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="space-y-2 pt-1 font-mono text-[11px]"
            >
              <div className="flex items-center justify-between gap-2 border border-enterprise-success/45 bg-enterprise-success/10 px-2.5 py-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-enterprise-success">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>200 OK · LIVE</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-enterprise-text">
                  <span>0 B → DISK</span>
                  <Check className="h-3 w-3 text-enterprise-success" />
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-enterprise-subtle">
                <span>POST /v1/chat/completions</span>
                <span className="text-enterprise-indigo">OpenAI · Anthropic</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
