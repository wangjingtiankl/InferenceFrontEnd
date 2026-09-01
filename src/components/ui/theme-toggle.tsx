import { useMemo } from 'react'
import { Sun, Moon, Monitor } from '@/components/ui/icon'
import { useTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const OPTIONS = useMemo<{ value: Theme; label: string; short: string }[]>(
    () => [
      { value: 'light', label: t('common.theme.light', { defaultValue: 'Light' }), short: t('common.theme.light', { defaultValue: 'Light' }) },
      { value: 'dark', label: t('common.theme.dark', { defaultValue: 'Dark' }), short: t('common.theme.dark', { defaultValue: 'Dark' }) },
      { value: 'system', label: t('common.theme.system', { defaultValue: 'Auto' }), short: t('common.theme.system', { defaultValue: 'Auto' }) },
    ],
    [t],
  )

  return (
    <div
      role="group"
      aria-label={t('common.theme.label', { defaultValue: 'Theme' })}
      className={cn(
        'inline-flex items-center rounded-full border border-[#222225] bg-[#111113] p-0.5 shadow-none',
        className,
      )}
    >
      {OPTIONS.map((o) => {
        const active = theme === o.value
        const isAuto = o.value === 'system'
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            aria-label={o.label}
            title={o.label}
            onClick={() => setTheme(o.value)}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-full px-2.5 font-mono text-xs font-medium tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
              active
                ? `bg-[#FAFAFA] text-[#000] shadow-sm ${isAuto ? 'ring-1 ring-[#6366F1]' : ''}`
                : 'text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA]',
            )}
          >
            {o.value === 'light' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : o.value === 'dark' ? (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden 2xl:inline">{o.short}</span>
          </button>
        )
      })}
    </div>
  )
}
