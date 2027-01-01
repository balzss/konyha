import {
  createBrowserRouter,
  createHashRouter,
  Navigate,
  Outlet,
  useLocation,
  type RouteObject,
  ScrollRestoration,
  useParams,
} from 'react-router-dom'
import Providers from '@/app/providers/index'
import HomePage from '@/features/recipes/pages/HomePage'
import IdeasPage from '@/features/ideas/IdeasPage'
import KnowledgeEntryPage from '@/features/knowledge/KnowledgeEntryPage'
import KnowledgePage from '@/features/knowledge/KnowledgePage'
import OnboardingPage from '@/features/onboarding/OnboardingPage'
import SettingsPage from '@/features/settings/SettingsPage'
import ShoppingListPage from '@/features/shopping-list/ShoppingListPage'
import { BottomNav } from '@/app/layout/BottomNav'
import { isDetailPage } from '@/app/layout/detail-page'
import { FeatureGate } from '@/components/layout/FeatureGate'
import type { FeatureKey } from '@shared/types'
import { RecipeRoute } from '@/features/recipes/routes'
import NotFoundPage from './NotFoundPage'
import ErrorPage from './ErrorPage'
import HomeRedirect from './HomeRedirect'
import { OnboardingGate } from './OnboardingGate'
import { isClientMode } from '@/lib/client-mode'
import ContributionsPage from '@/features/contributions/ContributionsPage'
import ContributePage from '@/features/contributions/ContributePage'
import ResetPage from '@/features/auth/ResetPage'
import SignupPage from '@/features/auth/SignupPage'
import LoginPage from './LoginPage'

// The archive and the editor load on demand to keep the first bundle small. They are also fetched
// when the browser is idle, so opening one rarely waits on the network. The pages reached from the
// bottom nav are small and bundled, so switching between them never waits.
const pages = {
  archive: () => import('@/features/recipes/pages/ArchivePage'),
  edit: () => import('@/features/recipes/edit/routes'),
}

const preloadPages = () => Object.values(pages).forEach((load) => load().catch(() => {}))
if (typeof window !== 'undefined') {
  const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 2000))
  window.addEventListener('load', () => idle(preloadPages), { once: true })
}

// Sends /recipes/<id> links to the /r/<id> recipe page.
function LegacyRecipeRedirect({ suffix = '' }: { suffix?: string }) {
  const { id } = useParams()
  return <Navigate to={`/r/${id}${suffix}`} replace />
}

// The page of each optional feature, shown only while the feature is on. How each one appears in
// the sidebar and bottom nav is in feature-nav.tsx. Typed by key, so a new feature needs a page.
const featureRoutes: Record<FeatureKey, RouteObject> = {
  ideas: {
    path: '/ideas',
    element: (
      <FeatureGate feature="ideas">
        <IdeasPage />
      </FeatureGate>
    ),
  },
  shoppingList: {
    path: '/shopping-list',
    element: (
      <FeatureGate feature="shoppingList">
        <ShoppingListPage />
      </FeatureGate>
    ),
  },
  archive: {
    path: '/archive',
    lazy: async () => {
      const [{ default: ArchivePage }, { EditorOnly }] = await Promise.all([
        pages.archive(),
        import('@/components/layout/EditorOnly'),
      ])
      return {
        Component: () => (
          <FeatureGate feature="archive">
            <EditorOnly>
              <ArchivePage />
            </EditorOnly>
          </FeatureGate>
        ),
      }
    },
  },
  contributions: {
    path: '/contributions',
    element: (
      <FeatureGate feature="contributions">
        <ContributionsPage />
      </FeatureGate>
    ),
  },
  knowledge: {
    path: '/knowledge',
    children: [
      {
        index: true,
        element: (
          <FeatureGate feature="knowledge">
            <KnowledgePage />
          </FeatureGate>
        ),
      },
      {
        path: 'new',
        element: (
          <FeatureGate feature="knowledge">
            <KnowledgeEntryPage />
          </FeatureGate>
        ),
      },
      {
        path: ':id',
        element: (
          <FeatureGate feature="knowledge">
            <KnowledgeEntryPage />
          </FeatureGate>
        ),
      },
    ],
  },
}

// Tells globals.css which view transition animation to play for the page that is opening
const pageKind = (pathname: string) => (isDetailPage(pathname) ? 'detail' : 'list')

function Root() {
  const { pathname } = useLocation()
  return (
    <Providers>
      {/* SidebarProvider is a flex row; stack the page above the BottomNav spacer */}
      <div data-page={pageKind(pathname)} className="flex w-full min-w-0 flex-col">
        <OnboardingGate>
          <Outlet />
        </OnboardingGate>
        {/* The setup is the only way on until it's done, so it has no menu */}
        {pathname !== '/welcome' && <BottomNav />}
      </div>
      <ScrollRestoration />
    </Providers>
  )
}

// Static hosting has no fallback to index.html, so the client build keeps the route in the hash
const createRouter = import.meta.env.VITE_MODE === 'client' ? createHashRouter : createBrowserRouter

export const router = createRouter([
  {
    element: <Root />,
    // Inside Root, so providers and the shell survive a page that throws
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { path: '/', element: isClientMode ? <HomePage /> : <HomeRedirect /> },
          { path: '/u/:handle', element: <HomePage /> },
          { path: '/u/:handle/contribute', element: <ContributePage /> },
          { path: '/login', element: <LoginPage /> },
          { path: '/signup/:token', element: <SignupPage /> },
          { path: '/reset/:token', element: <ResetPage /> },
          { path: '/welcome', element: <OnboardingPage /> },
          { path: '/settings', element: <SettingsPage /> },
          ...Object.values(featureRoutes),
          {
            path: '/r/new',
            lazy: async () => ({ Component: (await pages.edit()).NewRecipeRoute }),
          },
          { path: '/r/:id', element: <RecipeRoute /> },
          {
            path: '/r/:id/edit',
            lazy: async () => ({ Component: (await pages.edit()).EditRecipeRoute }),
          },
          { path: '/recipes/:id', element: <LegacyRecipeRedirect /> },
          { path: '/recipes/:id/edit', element: <LegacyRecipeRedirect suffix="/edit" /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
