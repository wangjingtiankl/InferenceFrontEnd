import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

/**
 * 控制台内 404 — 深链失效/手滑输错时留在控制台上下文里，
 * 提供“上一页 / 回总览”双出口，而不是被踢回公共营销首页。
 */
export function NotFound() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="font-mono text-6xl font-bold tracking-tight text-enterprise-text" aria-hidden="true">
        404
      </p>
      <h1 className="sr-only">{t('notFound.title')}</h1>
      <p className="max-w-[48ch] font-mono text-sm leading-6 text-enterprise-muted">{t('notFound.desc')}</p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => navigate(-1)}
        >
          {t('notFound.back')}
        </Button>
        <Button type="button" size="sm" className="rounded-full" onClick={() => navigate('/dashboard')}>
          {t('notFound.home')}
        </Button>
      </div>
    </div>
  )
}
