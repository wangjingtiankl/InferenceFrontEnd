import { useTranslation } from 'react-i18next'

const FAMILY_LOGOS: ReadonlyArray<string> = [
  '/media/logos/qwen-color.svg',
  '/media/logos/deepseek-color.svg',
  '/media/logos/zhipu-color.svg',
  '/media/logos/kimi-color.svg',
  '/media/logos/hunyuan-color.svg',
  '/media/logos/minimax-color.svg',
  '/media/logos/meta-color.svg',
  '/media/logos/mistral-color.svg',
  '/media/logos/gemma-color.svg',
  '/media/logos/phi-color.svg',
  '/media/logos/internlm-color.svg',
  '/media/logos/yi-color.svg',
  '/media/logos/baichuan-color.svg',
]

export function ModelFamilyGrid() {
  const { t } = useTranslation()
  const models = t('landing.hero.supportedModels', { returnObjects: true })
  if (!Array.isArray(models) || !models.length) return null
  return <div className="model-families">
    <p>{t('landing.hero.marqueeKicker')}</p>
    <ul aria-label={t('landing.hero.supportedModelsLabel')}>
      {models.map((model, i) => <li key={String(model)}>
        {FAMILY_LOGOS[i] && <img src={FAMILY_LOGOS[i]} alt="" width={20} height={20} loading="lazy" />}
        {String(model)}
      </li>)}
    </ul>
  </div>
}
