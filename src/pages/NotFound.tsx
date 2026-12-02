import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'

export function NotFound() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <BlueprintShell>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="font-mono text-6xl font-bold tracking-tight text-enterprise-text" aria-hidden="true">
          404
        </p>
        <h1 className="text-xl font-semibold tracking-tight text-enterprise-text">{t('notFound.title')}</h1>
        <p className="max-w-[48ch] text-sm leading-6 text-enterprise-muted">{t('notFound.desc')}</p>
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
    </BlueprintShell>
  )
}
