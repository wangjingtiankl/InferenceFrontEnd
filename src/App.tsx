import { useEffect, lazy, createElement, Suspense } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { useLocale } from '@/stores/locale'
import { resolveInitialLocale } from '@/i18n/config'
import { Layout } from '@/components/Layout'
import { RouteErrorBoundary } from '@/components/ErrorBoundary'
import { ROUTE_MANIFEST } from '@/lib/nav'
import { enRedirectTarget, isPublicPath, SITE_PATHS, toEnPath, urlLocale } from '@/lib/publicLocale'
import { reportPageView } from '@/lib/report'
import type { NavPath } from '@/lib/nav'
import { Landing } from '@/pages/Landing'

const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('@/pages/Register').then((m) => ({ default: m.Register })))
const PrivacyPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.TermsPage })))
const Docs = lazy(() => import('@/pages/Docs').then((m) => ({ default: m.Docs })))
const Calculator = lazy(() => import('@/pages/Calculator').then((m) => ({ default: m.Calculator })))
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
const Eval = lazy(() => import('@/pages/Eval').then((m) => ({ default: m.Eval })))
const EvalDetail = lazy(() => import('@/pages/EvalDetail').then((m) => ({ default: m.EvalDetail })))
const ApiKeys = lazy(() => import('@/pages/ApiKeys').then((m) => ({ default: m.ApiKeys })))
const Billing = lazy(() => import('@/pages/Billing').then((m) => ({ default: m.Billing })))
const Contracts = lazy(() => import('@/pages/Contracts').then((m) => ({ default: m.Contracts })))
const Notifications = lazy(() => import('@/pages/Notifications').then((m) => ({ default: m.Notifications })))
const Observability = lazy(() => import('@/pages/Observability').then((m) => ({ default: m.Observability })))
const Audit = lazy(() => import('@/pages/Audit').then((m) => ({ default: m.Audit })))
const OrgMembers = lazy(() => import('@/pages/OrgMembers').then((m) => ({ default: m.OrgMembers })))
const AdminAnnouncements = lazy(
  () => import('@/pages/AdminAnnouncements').then((m) => ({ default: m.AdminAnnouncements })),
)
const AdminDedicatedProfiles = lazy(
  () => import('@/pages/AdminDedicatedProfiles').then((m) => ({ default: m.AdminDedicatedProfiles })),
)
const Projects = lazy(() => import('@/pages/Projects').then((m) => ({ default: m.Projects })))
const ProjectDetail = lazy(() => import('@/pages/ProjectDetail').then((m) => ({ default: m.ProjectDetail })))
const NotFound = lazy(() => import('@/pages/NotFound').then((m) => ({ default: m.NotFound })))

const PAGES: Record<NavPath, LazyExoticComponent<ComponentType>> = {
  '/dashboard': Dashboard,
  '/datasets': Datasets,
  '/training': Training,
  '/eval': Eval,
  '/deployments': Deployments,
  '/playground': Playground,
  '/models': Models,
  '/api-keys': ApiKeys,
  '/billing': Billing,
  '/notifications': Notifications,
  '/contracts': Contracts,
  '/projects': Projects,
  '/observability': Observability,
  '/audit': Audit,
  '/members': OrgMembers,
}

function Protected({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-enterprise-muted">
        {t('common.loading')}
      </div>
    )
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <>{children}</>
}

function EnPrefixRedirect() {
  const location = useLocation()
  const target = enRedirectTarget(location.pathname, location.search, location.hash)
  return <Navigate to={target ?? '/__en_redirect_invalid__'} replace />
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { refresh } = useAuth()
  const location = useLocation()
  useEffect(() => {
    if (isPublicPath(location.pathname)) return
    void refresh()
  }, [refresh, location.pathname])
  return <>{children}</>
}

function LocaleGate() {
  const location = useLocation()
  const applyLocale = useLocale((s) => s.applyLocale)
  useEffect(() => {
    applyLocale(urlLocale(location.pathname) ?? resolveInitialLocale())
  }, [applyLocale, location.pathname])
  return null
}

function PageViewBeacon() {
  const { pathname } = useLocation()
  useEffect(() => {
    reportPageView(pathname)
  }, [pathname])
  return null
}

function RouteFallback() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-[max(40vh,200px)] items-center justify-center p-8"
    >
      <div className="flex flex-col items-center gap-3 text-sm text-enterprise-muted">
        <div
          className="h-8 w-8 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-enterprise-border border-t-enterprise-indigo"
          aria-hidden="true"
        />
        <span>{t('common.loading')}</span>
      </div>
    </div>
  )
}

function withSuspense(node: React.ReactNode) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteFallback />}>{node}</Suspense>
    </RouteErrorBoundary>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <LocaleGate />
      <AuthGate>
        <Routes>
          {['/', ...SITE_PATHS].flatMap(path => [path, toEnPath(path)]).map(path => (
            <Route key={path} path={path} element={<RouteErrorBoundary><Landing /></RouteErrorBoundary>} />
          ))}
          <Route path="/login" element={withSuspense(<Login />)} />
          <Route path="/register" element={withSuspense(<Register />)} />
          <Route path="/privacy" element={withSuspense(<PrivacyPage />)} />
          <Route path="/terms" element={withSuspense(<TermsPage />)} />
          <Route path="/docs" element={withSuspense(<Docs />)} />
          <Route path="/calculator" element={withSuspense(<Calculator />)} />
          <Route path="/en/login" element={withSuspense(<Login />)} />
          <Route path="/en/register" element={withSuspense(<Register />)} />
          <Route path="/en/privacy" element={withSuspense(<PrivacyPage />)} />
          <Route path="/en/terms" element={withSuspense(<TermsPage />)} />
          <Route path="/en/docs" element={withSuspense(<Docs />)} />
          <Route path="/en/calculator" element={withSuspense(<Calculator />)} />
          <Route
            element={
              <Protected>
                <PageViewBeacon />
                <Layout />
              </Protected>
            }
          >
            {ROUTE_MANIFEST.map((e) => (
              <Route key={e.to} path={e.to.slice(1)} element={withSuspense(createElement(PAGES[e.to]))} />
            ))}
            <Route path="training/:id" element={withSuspense(<TrainingDetail />)} />
            <Route path="eval/:runId" element={withSuspense(<EvalDetail />)} />
            <Route path="deployments/:id" element={withSuspense(<DeploymentDetail />)} />
            <Route path="models/:modelId" element={withSuspense(<ModelDetail />)} />
            <Route path="projects/:projectId" element={withSuspense(<ProjectDetail />)} />
            <Route path="admin/announcements" element={withSuspense(<AdminAnnouncements />)} />
            <Route path="admin/dedicated-profiles" element={withSuspense(<AdminDedicatedProfiles />)} />
            <Route path="en/*" element={<EnPrefixRedirect />} />
            <Route path="*" element={withSuspense(<NotFound />)} />
          </Route>
        </Routes>
      </AuthGate>
    </BrowserRouter>
  )
}
