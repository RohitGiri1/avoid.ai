import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Nav } from '@/components/layout/Nav'
import { site } from '@/data/site'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger } from '@/lib/gsap'
import { destroyLenis, getLenis, initLenis } from '@/lib/lenis'

const ROUTE_TITLES: Record<string, string> = {
  '/': `${site.productName} — ${site.tagline}`,
  '/demo/underwriting': `Underwriting Demo | ${site.productName}`,
  '/demo/compliance': `Compliance Demo | ${site.productName}`,
  '/team': `Team | ${site.productName}`,
}

export function AppShell() {
  const prefersReducedMotion = useReducedMotion()
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (prefersReducedMotion) {
      destroyLenis()
      return
    }

    const controller = initLenis()
    const handleResize = () => ScrollTrigger.refresh()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      controller.destroy()
    }
  }, [prefersReducedMotion])

  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] ?? `404 | ${site.productName}`

    if (!hash) {
      const lenis = getLenis()
      if (lenis && !prefersReducedMotion) {
        lenis.scrollTo(0, { immediate: true })
      } else {
        window.scrollTo(0, 0)
      }
    }

    ScrollTrigger.refresh()
  }, [pathname, hash, prefersReducedMotion])

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper"
      >
        Skip to main content
      </a>

      <Nav />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-paper px-5 py-8 text-xs text-muted sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono">
              {site.companyName} · {site.tagline}
            </p>
            <p className="mt-1 font-mono text-[0.6875rem] text-muted">{site.footerNote}</p>
          </div>
          <p className="font-mono">Prepared for {site.investor.name}</p>
        </div>
      </footer>
    </div>
  )
}
