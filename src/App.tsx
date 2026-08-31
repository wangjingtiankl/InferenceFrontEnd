import { useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Layout } from '@/components/Layout'

// 15+ top-level routes are lazy-loaded so initial download is only shell + current route.
// Vendor deps are split via vite manualChunks (see vite.config.ts).
const Landing = lazy(() => import('@/pages/Landing').then((m) => ({ default: m.Landing })))
const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('@/pages/Register').then((m) => ({ default: m.Register })))
const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Models = lazy(() => import('@/pages/Models').then((m) => ({ default: m.Models })))
const ModelDetail = lazy(() => import('@/pages/ModelDetail').then((m) => ({ default: m.ModelDetail })))
const Deployments = lazy(() => import('@/pages/Deployments').then((m) => ({ default: m.Deployments })))
const DeploymentDetail = lazy(
  () => import('@/pages/DeploymentDetail').then((m) => ({ default: m.DeploymentDetail })),
)
const Playground = lazy(() => import('@/pages/Playground').then((m) => ({ default: m.Playground })))
const Datasets = lazy(() => import('@/pages/Datasets').then((m) => ({ default: m.Datasets })))
const Training = lazy(() => import('@/pages/Training').then((m) => ({ default: m.Training })))
const TrainingDetail = lazy(
  () => import('@/pages/TrainingDetail').then((m) => ({ default: m.TrainingDetail })),
)
const Quantization = lazy(() => import('@/pages/Quantization').then((m) => ({ default: m.Quantization })))
const GpuCatalog = lazy(() => import('@/pages/GpuCatalog').then((m) => ({ default: m.GpuCatalog })))
const ApiKeys = lazy(() => import('@/pages/ApiKeys').then((m) => ({ default: m.ApiKeys })))
const Billing = lazy(() => import('@/pages/Billing').then((m) => ({ default: m.Billing })))
const Observability = lazy(
  () => import('@/pages/Observability').then((m) => ({ default: m.Observability })),
)

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-sm text-[#A1A1AA]">
        Loading session…
      </div>
    )
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

const PUBLIC_PATHS = ['/', '/login', '/register']

function AuthGate({ children }: { children: React.ReactNode }) {
  const { refresh } = useAuth()
  const location = useLocation()
  useEffect(() => {
    if (PUBLIC_PATHS.includes(location.pathname)) return
    void refresh()
  }, [refresh, location.pathname])
  return <>{children}</>
}

/**
 * Explicit loading fallback — avoids white flash / layout shift.
 * Fixed min-height keeps Layout chrome stable while chunk loads.
 * Chunk load failures bubble to the global ErrorBoundary (main.tsx) which shows Retry/Reload.
 * Tailwind arbitrary: keep max(40vh,200px) without space (space requires max(40vh,_200px) or purge drops it).
 */
function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-[max(40vh,200px)] items-center justify-center p-8"
    >
      <div className="flex flex-col items-center gap-3 font-mono text-sm text-[#A1A1AA]">
        <div
          className="h-8 w-8 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-[#222225] border-t-[#6366F1]"
          aria-hidden="true"
        />
        <span>Loading…</span>
      </div>
    </div>
  )
}

function withSuspense(node: React.ReactNode) {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>
}

export function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <Routes>
          <Route path="/" element={withSuspense(<Landing />)} />
          <Route path="/login" element={withSuspense(<Login />)} />
          <Route path="/register" element={withSuspense(<Register />)} />
          <Route
            element={
              <Protected>
                <Layout />
              </Protected>
            }
          >
            <Route path="dashboard" element={withSuspense(<Dashboard />)} />
            <Route path="models" element={withSuspense(<Models />)} />
            <Route path="models/:modelId" element={withSuspense(<ModelDetail />)} />
            <Route path="deployments" element={withSuspense(<Deployments />)} />
            <Route path="deployments/:id" element={withSuspense(<DeploymentDetail />)} />
            <Route path="playground" element={withSuspense(<Playground />)} />
            <Route path="datasets" element={withSuspense(<Datasets />)} />
            <Route path="training" element={withSuspense(<Training />)} />
            <Route path="training/:id" element={withSuspense(<TrainingDetail />)} />
            <Route path="quantization" element={withSuspense(<Quantization />)} />
            <Route path="gpu" element={withSuspense(<GpuCatalog />)} />
            <Route path="keys" element={withSuspense(<ApiKeys />)} />
            <Route path="billing" element={withSuspense(<Billing />)} />
            <Route path="observability" element={withSuspense(<Observability />)} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthGate>
    </BrowserRouter>
  )
}
