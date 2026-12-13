import { Wordmark } from '@/components/ui/Wordmark'
import { site } from '@/data/site'

export function MobileScreenLock() {
  return (
    <section
      data-testid="mobile-screen-lock"
      aria-labelledby="mobile-lock-heading"
      className="flex min-h-dvh w-full items-center justify-center bg-paper px-5 py-10 text-ink"
    >
      <div className="card-surface w-full max-w-md bg-[#f2efe8] p-7 sm:p-9">
        <div className="flex items-center justify-between gap-3">
          <Wordmark className="text-3xl text-ink" />
          <span className="mono-label rounded-full border border-line bg-paper px-2.5 py-1 text-[0.6875rem] text-muted">
            {site.stageBadge}
          </span>
        </div>

        {/* Minimal desktop/tablet screen frame graphic */}
        <div aria-hidden="true" className="mt-7 flex items-center justify-start">
          <svg
            width="84"
            height="54"
            viewBox="0 0 84 54"
            fill="none"
            className="text-ink"
          >
            <rect
              x="2"
              y="2"
              width="80"
              height="44"
              rx="6"
              fill="#f7f5f0"
              stroke="currentColor"
              strokeWidth="2"
            />
            <line x1="22" y1="52" x2="62" y2="52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="16" y1="24" x2="68" y2="24" stroke="#e4e0d8" strokeWidth="2" />
            <line x1="16" y1="24" x2="40" y2="24" stroke="currentColor" strokeWidth="2" />
            <circle cx="40" cy="24" r="4" fill="#ff4b3a" />
          </svg>
        </div>

        <h1
          id="mobile-lock-heading"
          className="mt-6 font-sans text-3xl font-bold leading-[1.05] tracking-[-0.025em] text-ink"
        >
          Open this on a <span className="accent-word font-normal">bigger</span> screen.
        </h1>

        <p className="mt-4 text-base leading-relaxed text-ink/85">
          To experience this site, please open it on a big screen.{' '}
          <span className="font-medium text-ink">{site.productName}</span> is built for tablet,
          laptop, and desktop displays.
        </p>

        <div className="mt-7 border-t border-line pt-4">
          <p className="font-mono text-xs text-muted">
            {site.companyName} · {site.tagline}
          </p>
        </div>
      </div>
    </section>
  )
}
