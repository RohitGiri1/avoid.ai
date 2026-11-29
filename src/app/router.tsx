import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'

function lazyRoute(loader: () => Promise<{ default: ComponentType }>) {
  const LazyComponent = lazy(loader)
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[70dvh] w-full max-w-6xl items-center px-5 py-24 sm:px-8">
          <span className="mono-label text-muted">Loading…</span>
        </div>
      }
    >
      {createElement(LazyComponent)}
    </Suspense>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        index: true,
        element: lazyRoute(() => import('@/pages/Story')),
      },
      {
        path: 'demo/underwriting',
        element: lazyRoute(() => import('@/pages/DemoUnderwriting')),
      },
      {
        path: 'demo/compliance',
        element: lazyRoute(() => import('@/pages/DemoCompliance')),
      },
      {
        path: 'team',
        element: lazyRoute(() => import('@/pages/Team')),
      },
      {
        path: '*',
        element: lazyRoute(() => import('@/pages/NotFound')),
      },
    ],
  },
])
