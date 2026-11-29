import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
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
        path: 'demo',
        element: <Navigate to="/demo/underwriting" replace />,
      },
      {
        path: 'demo/underwriting',
        element: lazyRoute(() => import('@/pages/DemoUnderwriting')),
      },
      {
        path: 'demo/compliance',
        element: lazyRoute(() => import('@/pages/DemoCompliance')),
      },
      ...(import.meta.env.DEV
        ? [
            {
              path: 'demo/_selftest',
              element: lazyRoute(() => import('@/demo/__fixtures__/SelfTestPage')),
            },
          ]
        : []),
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
