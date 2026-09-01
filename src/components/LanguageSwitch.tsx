import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { cn } from '@/lib/utils'

export function LanguageSwitch({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { locale, setLocale } = useLocale()

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    // toggle between zh/en on arrow
    setLocale(locale === 'zh' ? 'en' : 'zh')
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('common.language', { defaultValue: 'Language' })}
      className={cn('inline-flex rounded-full border border-[#222225] bg-[#111113] p-0.5', className)}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        role="radio"
        lang="zh"
        aria-checked={locale === 'zh'}
        tabIndex={locale === 'zh' ? 0 : -1}
        onClick={() => setLocale('zh')}
        className={cn(
          'rounded-full px-3 py-1 font-mono text-xs font-medium tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
          locale === 'zh' ? 'bg-[#FAFAFA] text-[#000]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]',
        )}
      >
        中文
      </button>
      <button
        type="button"
        role="radio"
        lang="en"
        aria-checked={locale === 'en'}
        tabIndex={locale === 'en' ? 0 : -1}
        onClick={() => setLocale('en')}
        className={cn(
          'rounded-full px-3 py-1 font-mono text-xs font-medium tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
          locale === 'en' ? 'bg-[#FAFAFA] text-[#000]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]',
        )}
      >
        EN
      </button>
    </div>
  )
}
