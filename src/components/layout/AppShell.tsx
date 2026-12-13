import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { MobileScreenLock } from '@/components/layout/MobileScreenLock'
import { Nav } from '@/components/layout/Nav'
import { site } from '@/data/site'
import { useMobileScreenLock } from '@/hooks/useMobileScreenLock'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ScrollTrigger } from '@/lib/gsap'
import { destroyLenis, getLenis, initLenis } from '@/lib/lenis'
import { getRouteMeta } from '@/lib/routeMeta'

export function AppShell() {
  const prefersReducedMotion = useReducedMotion()
  const isMobileLocked = useMobileScreenLock()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const [routeAnnouncement, setRouteAnnouncement] = useState('')
  const isFirstLoadRef = useRef(true)
  const prevPathnameRef = useRef(pathname)

  useEffect(() => {
    if (prefersReducedMotion || isMobileLocked) {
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
  }, [prefersReducedMotion, isMobileLocked])

  useEffect(() => {
    const meta = getRouteMeta(pathname)
    document.title = meta.title

    const isInitialLoad = isFirstLoadRef.current
    const pathnameChanged = prevPathnameRef.current !== pathname
    isFirstLoadRef.current = false
    prevPathnameRef.current = pathname

    if (!isInitialLoad && pathnameChanged) {
      if (!hash && navigationType !== 'POP') {
        window.scrollTo(0, 0)
        const lenis = getLenis()
        if (lenis && !prefersReducedMotion) {
          lenis.scrollTo(0, { immediate: true })
        }
      }
      setRouteAnnouncement(meta.announcement)
    }

    ScrollTrigger.refresh()

    if (isInitialLoad || !pathnameChanged || isMobileLocked) {
      return
    }

    // Wait for lazy route chunk to render its <h1> before moving focus (never on initial load).
    const mainEl = document.getElementById('main-content')
    if (!mainEl) return

    let disposed = false
    let observer: MutationObserver | null = null
    let rafId = 0

    const focusHeading = () => {
      if (disposed) return false
      const heading = mainEl.querySelector('h1')
      if (!heading) return false
      if (!heading.hasAttribute('tabindex')) {
        heading.setAttribute('tabindex', '-1')
      }
      heading.focus({ preventScroll: true })
      return true
    }

    if (!focusHeading()) {
      observer = new MutationObserver(() => {
        if (focusHeading()) {
          observer?.disconnect()
          observer = null
        }
      })
      observer.observe(mainEl, { childList: true, subtree: true })
    }

    // Re-focus once after GSAP pin-spacer wrapping settles on route change (e.g. navigating back to '/')
    let raf2Id = 0
    rafId = window.requestAnimationFrame(() => {
      raf2Id = window.requestAnimationFrame(() => {
        if (disposed) return
        const heading = mainEl.querySelector('h1')
        const active = document.activeElement
        if (heading && (!active || active === document.body)) {
          focusHeading()
        }
      })
    })

    return () => {
      disposed = true
      observer?.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      if (raf2Id) window.cancelAnimationFrame(raf2Id)
    }
  }, [pathname, hash, navigationType, prefersReducedMotion, isMobileLocked])

  if (isMobileLocked) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-dvh bg-paper text-ink outline-none">
        <MobileScreenLock />
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper"
      >
        Skip to main content
      </a>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="route-announcer"
        className="visually-hidden"
      >
        {routeAnnouncement}
      </div>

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
