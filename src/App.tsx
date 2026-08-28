import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Layout } from '@/components/Layout'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'
import { Landing } from '@/pages/Landing'
import { Dashboard } from '@/pages/Dashboard'
import { Models } from '@/pages/Models'
import { ModelDetail } from '@/pages/ModelDetail'
import { Deployments } from '@/pages/Deployments'
import { DeploymentDetail } from '@/pages/DeploymentDetail'
import { Playground } from '@/pages/Playground'
import { Datasets } from '@/pages/Datasets'
import { Training } from '@/pages/Training'
import { TrainingDetail } from '@/pages/TrainingDetail'
import { Quantization } from '@/pages/Quantization'
import { GpuCatalog } from '@/pages/GpuCatalog'
import { ApiKeys } from '@/pages/ApiKeys'
import { Billing } from '@/pages/Billing'
import { Observability } from '@/pages/Observability'

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">Loading session…</div>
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

export function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<Protected><Layout /></Protected>}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="models" element={<Models />} />
            <Route path="models/:modelId" element={<ModelDetail />} />
            <Route path="deployments" element={<Deployments />} />
            <Route path="deployments/:id" element={<DeploymentDetail />} />
            <Route path="playground" element={<Playground />} />
            <Route path="datasets" element={<Datasets />} />
            <Route path="training" element={<Training />} />
            <Route path="training/:id" element={<TrainingDetail />} />
            <Route path="quantization" element={<Quantization />} />
            <Route path="gpu" element={<GpuCatalog />} />
            <Route path="keys" element={<ApiKeys />} />
            <Route path="billing" element={<Billing />} />
            <Route path="observability" element={<Observability />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthGate>
    </BrowserRouter>
  )
}
