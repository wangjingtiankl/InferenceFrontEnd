import { useTranslation } from 'react-i18next'
import { blueprintLabel } from './shared'

const FAMILY_META: ReadonlyArray<{
  vendor: string
  logoSrc: string
}> = [
  { vendor: 'Alibaba Cloud', logoSrc: '/media/logos/qwen-color.svg' },
  { vendor: 'DeepSeek AI', logoSrc: '/media/logos/deepseek-color.svg' },
  { vendor: 'Meta AI', logoSrc: '/media/logos/meta-color.svg' },
  { vendor: 'Zhipu AI', logoSrc: '/media/logos/zhipu-color.svg' },
]

export function ModelFamilyGrid() {
  const { t } = useTranslation()
  const supportedModels = t('landing.hero.supportedModels', { returnObjects: true }) as unknown as string[]

  return (
    <div
      aria-label={String(t('landing.hero.supportedModelsLabel'))}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2 py-3.5 lg:pl-6"
    >
      <span aria-hidden="true" className={blueprintLabel}>MODELS</span>
      <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
        {supportedModels.map((model, idx) => {
          const isTail = idx === supportedModels.length - 1
          const meta = !isTail ? FAMILY_META[idx] : undefined
          return (
            <span key={model} className="inline-flex items-center gap-1.5">
              {meta ? (
                <img
                  src={meta.logoSrc}
                  alt=""
                  aria-hidden="true"
                  width={16}
                  height={16}
                  loading="eager"
                  decoding="async"
                  className="h-4 w-4 shrink-0 object-contain opacity-80 saturate-75 transition-all duration-fast hover:opacity-100 hover:saturate-100"
                />
              ) : (
                <span aria-hidden="true" className="h-3 w-px bg-enterprise-border-strong" />
              )}
              <span
                className={`font-sans text-xs sm:text-sm ${
                  isTail
                    ? 'text-enterprise-muted'
                    : 'font-medium text-enterprise-text'
                }`}
              >
                {model}
              </span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
