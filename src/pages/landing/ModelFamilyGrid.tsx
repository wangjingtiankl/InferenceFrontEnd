import { useTranslation } from 'react-i18next'

const FAMILY_LOGOS: ReadonlyArray<string> = [
  '/media/logos/qwen-color.svg',
  '/media/logos/deepseek-color.svg',
  '/media/logos/zhipu-color.svg',
  '/media/logos/kimi-color.svg',
  '/media/logos/hunyuan-color.svg',
  '/media/logos/minimax-color.svg',
  '/media/logos/internlm-color.svg',
  '/media/logos/yi-color.svg',
  '/media/logos/baichuan-color.svg',
  '/media/logos/modelscope-color.svg',
  '/media/logos/meta-color.svg',
]

function MarqueeGroup({ models, hidden }: { models: ReadonlyArray<string>; hidden?: boolean }) {
  return (
    <div className="landing-marquee-group" aria-hidden={hidden || undefined}>
      {models.map((model, idx) => {
        const logoSrc = FAMILY_LOGOS[idx]
        return (
          <span key={`${model}-${idx}`} className="landing-marquee-brand">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt=""
                aria-hidden="true"
                width={17}
                height={17}
                loading="eager"
                decoding="async"
                className="landing-marquee-logo"
              />
            ) : null}
            <span>{model}</span>
          </span>
        )
      })}
    </div>
  )
}

export function ModelFamilyGrid() {
  const { t } = useTranslation()
  const rawModels = t('landing.hero.supportedModels', { returnObjects: true })
  const supportedModels = Array.isArray(rawModels) ? (rawModels as string[]) : []

  if (supportedModels.length === 0) return null

  return (
    <div
      aria-label={String(t('landing.hero.supportedModelsLabel'))}
      className="mt-12 flex w-full max-w-[980px] flex-col items-center gap-3 sm:mt-14"
    >
      <p className="font-mono text-xs tracking-wide text-enterprise-subtle">
        {t('landing.hero.marqueeKicker')}
      </p>
      <div className="landing-marquee-viewport">
        <div className="landing-marquee-track">
          <MarqueeGroup models={supportedModels} />
          <MarqueeGroup models={supportedModels} hidden />
        </div>
      </div>
    </div>
  )
}
