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
  { vendor: 'ModelScope', logoSrc: '/media/logos/modelscope-color.svg' },
]

export function ModelFamilyGrid() {
  const { t } = useTranslation()
  const supportedModels = t('landing.hero.supportedModels', { returnObjects: true }) as unknown as string[]

  return (
    <div className="mt-px bg-enterprise-border">
      <div className="flex items-center justify-between bg-enterprise-surface/60 px-4 py-2 sm:px-6">
        <span className={blueprintLabel}>{t('landing.hero.supportedModelsLabel')}</span>
        <span className="font-mono text-xs text-enterprise-subtle">ModelScope Hub</span>
      </div>
      <div className="mt-px grid grid-cols-2 gap-px bg-enterprise-border sm:grid-cols-3 lg:grid-cols-5">
        {supportedModels.map((model, idx) => {
          const isTail = idx === supportedModels.length - 1
          const meta = FAMILY_META[idx] ?? FAMILY_META[FAMILY_META.length - 1]!
          return (
            <div
              key={model}
              className={`group flex min-w-0 items-center justify-center gap-3 px-4 py-4 transition-colors duration-fast sm:py-5 ${
                isTail
                  ? 'col-span-2 bg-enterprise-surface/70 hover:bg-enterprise-raised sm:col-span-1'
                  : 'bg-enterprise-bg hover:bg-enterprise-surface'
              }`}
            >
              <img
                src={meta.logoSrc}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
                loading="eager"
                decoding="async"
                className="h-6 w-6 shrink-0 object-contain transition-transform duration-fast group-hover:scale-105 motion-reduce:transition-none"
              />
              <div className="min-w-0">
                <p
                  className={`truncate font-sans text-sm font-semibold tracking-tight ${
                    isTail
                      ? 'text-enterprise-indigo'
                      : 'text-enterprise-text'
                  }`}
                >
                  {model}
                </p>
                <p className="truncate font-mono text-[11px] leading-4 text-enterprise-subtle">
                  {meta.vendor}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
