import '@/i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ToastProvider } from '@/components/ui/toast'
import { qc } from '@/lib/queryClient'
import { installGlobalErrorReporters } from '@/lib/report'
import './index.css'

// Dogfood observability: window.onerror + unhandledrejection →
// POST /observability/client-events (fire-and-forget, throttled, deduped).
installGlobalErrorReporters()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
