import { Link, useLocation, useNavigate } from 'react-router'
import { ScrollProgress } from '@/components/layout/ScrollProgress'
import { Button } from '@/components/ui/Button'
import { Wordmark } from '@/components/ui/Wordmark'
import { site } from '@/data/site'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { scrollToElement } from '@/lib/lenis'

export function Nav() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()

  const handleSkipToAsk = () => {
    const askSection = document.getElementById('ask')
    if (location.pathname === '/' && askSection) {
      scrollToElement(askSection, prefersReducedMotion)
      return
    }
    navigate('/#ask')
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-8">
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            aria-label={`${site.productName} home`}
            className="inline-flex min-h-10 items-center text-ink no-underline"
          >
            <Wordmark />
          </Link>
          <span className="mono-label hidden rounded-full border border-line px-2.5 py-0.5 text-[0.6875rem] text-muted min-[480px]:inline-flex">
            {site.stageBadge}
          </span>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-5">
          <Link
            to="/demo/underwriting"
            className="inline-flex min-h-10 items-center whitespace-nowrap px-1.5 text-xs font-medium text-ink underline-offset-4 hover:underline sm:text-sm"
          >
            Try the demo
          </Link>
          <Link
            to="/team"
            className="inline-flex min-h-10 items-center whitespace-nowrap px-1.5 text-xs font-medium text-ink underline-offset-4 hover:underline sm:text-sm"
          >
            Team
          </Link>
          <Button variant="primary" size="sm" onClick={handleSkipToAsk}>
            Skip to ask
          </Button>
        </nav>
      </div>
      <ScrollProgress />
    </header>
  )
}
