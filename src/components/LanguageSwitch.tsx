import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Globe } from 'lucide-react'
import { useLocale } from '@/stores/locale'
import { cn } from '@/lib/utils'
import { isEnPublicPath, isPublicPath, toEnPath, toZhPath } from '@/lib/publicLocale'
import type { Locale } from '@/i18n/config'

export function LanguageSwitch({ className, compact, sharp }: { className?: string; compact?: boolean; sharp?: boolean }) {
  const { t, i18n } = useTranslation()
  const { locale, setLocale } = useLocale()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const radius = sharp ? 'rounded-none' : 'rounded-full'

  const activeLocale: Locale = i18n.language === 'en' ? 'en' : 'zh'
  useEffect(() => {
    if (locale !== activeLocale) setLocale(activeLocale)
  }, [activeLocale, locale, setLocale])

  const onPublic = isPublicPath(pathname)
  const onEn = isEnPublicPath(pathname)
  const switchTo = (target: Locale) => {
    if (!onPublic) return setLocale(target)
    if (target === 'en' && !onEn) {
      setLocale('en')
      navigate(toEnPath(pathname))
    } else if (target === 'zh' && onEn) {
      setLocale('zh')
      navigate(toZhPath(pathname))
    } else {
      setLocale(target)
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => switchTo(activeLocale === 'zh' ? 'en' : 'zh')}
        aria-label={t('common.language', { defaultValue: 'Language' })}
        title={t('common.language', { defaultValue: 'Language' })}
        className={cn(
          `inline-flex h-9 items-center gap-1.5 ${radius} border border-enterprise-border bg-enterprise-surface px-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg`,
          className,
        )}
      >
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        {activeLocale === 'zh' ? '中' : 'EN'}
      </button>
    )
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    switchTo(activeLocale === 'zh' ? 'en' : 'zh')
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('common.language', { defaultValue: 'Language' })}
      className={cn(`inline-flex ${radius} border border-enterprise-border bg-enterprise-surface p-0.5`, className)}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        role="radio"
        lang="zh"
        aria-checked={activeLocale === 'zh'}
        tabIndex={activeLocale === 'zh' ? 0 : -1}
        onClick={() => switchTo('zh')}
        className={cn(
          `inline-flex h-9 items-center ${radius} px-2 text-xs font-medium tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:px-3`,
          activeLocale === 'zh' ? 'bg-enterprise-bg text-enterprise-text shadow-sm' : 'text-enterprise-muted hover:text-enterprise-text',
        )}
      >
        中文
      </button>
      <button
        type="button"
        role="radio"
        lang="en"
        aria-checked={activeLocale === 'en'}
        tabIndex={activeLocale === 'en' ? 0 : -1}
        onClick={() => switchTo('en')}
        className={cn(
          `inline-flex h-9 items-center ${radius} px-2 text-xs font-medium tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:px-3`,
          activeLocale === 'en' ? 'bg-enterprise-bg text-enterprise-text shadow-sm' : 'text-enterprise-muted hover:text-enterprise-text',
        )}
      >
        EN
      </button>
    </div>
  )
}
