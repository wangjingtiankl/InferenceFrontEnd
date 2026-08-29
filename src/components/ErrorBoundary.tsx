import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

type State = { hasError: boolean; error: unknown }

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, error: null }
  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, error }
  }
  componentDidCatch(error: unknown, info: unknown) {
    console.error('ErrorBoundary', error, info)
  }
  render() {
    if (!this.state.hasError) return this.props.children
    const msg =
      this.state.error instanceof Error ? this.state.error.message : String(this.state.error)
    return (
      <div className="mx-auto max-w-2xl p-6">
        <Card>
          <CardHeader>
            <CardTitle>Something went wrong</CardTitle>
            <CardDescription className="break-all">{msg}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button onClick={() => this.setState({ hasError: false, error: null })}>Retry</Button>
            <Button variant="outline" onClick={() => location.reload()}>
              Reload
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }
}

export function InlineError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error'
  const code = (() => {
    if (error === null || typeof error !== 'object' || !('code' in error)) return undefined
    const raw: unknown = error.code
    return typeof raw === 'string' ? raw : undefined
  })()
  return (
    <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
      {code && <span className="font-mono font-semibold">{code}: </span>}
      {msg}
      {onRetry && (
        <Button variant="outline" size="sm" className="ml-2" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}
