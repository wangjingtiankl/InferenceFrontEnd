import * as React from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { reportError } from '@/lib/report'
import { isEnPublicPath, isPublicPath, toZhPath } from '@/lib/publicLocale'

type State = { hasError: boolean; error: unknown }

function ErrorFallback({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation()
  const msg = error instanceof Error ? error.message : String(error)
  const requestId =
    typeof error === 'object' && error !== null && 'requestId' in error
      ? String((error as { requestId?: unknown }).requestId ?? '')
      : ''
  return (
    <div className="mx-auto max-w-2xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('common.errorTitle')}</CardTitle>
          <CardDescription className="break-all">{msg}</CardDescription>
          {requestId ? (
            <CardDescription className="break-all font-mono text-xs">
              {t('common.errorReportId', { id: requestId })}
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button onClick={onRetry}>{t('common.retry')}</Button>
          <Button variant="outline" onClick={() => location.reload()}>
            {t('common.reload')}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, error: null }
  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, error }
  }
  componentDidCatch(error: unknown, info: unknown) {
    console.error('ErrorBoundary', error, info)
    const componentStack =
      typeof info === 'object' && info !== null && 'componentStack' in info
        ? String((info as { componentStack?: unknown }).componentStack ?? '')
        : ''
    reportError(error, 'error_boundary', {
      extra: { componentStack: componentStack.slice(0, 1000) },
    })
  }
  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <ErrorFallback
        error={this.state.error}
        onRetry={() => this.setState({ hasError: false, error: null })}
      />
    )
  }
}

export function RouteErrorBoundary({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const page = isEnPublicPath(pathname) && isPublicPath(pathname) ? toZhPath(pathname) : pathname
  return <ErrorBoundary key={page}>{children}</ErrorBoundary>
}
