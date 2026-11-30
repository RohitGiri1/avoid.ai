import { useEffect, useId, useRef, useState } from 'react'
import type { ContactConfig, InvestorConfig } from '@/data/site'
import { teamCopy } from '@/data/teamCopy'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, useGSAP } from '@/lib/gsap'
import { resolveTeamContacts, shouldShowBullTugOfWar } from '@/lib/team'

export interface TugOfWarStageProps {
  investor: InvestorConfig
  contact: ContactConfig
}

export function TugOfWarStage({ investor, contact }: TugOfWarStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const scrubTlRef = useRef<gsap.core.Timeline | null>(null)
  const resolveTlRef = useRef<gsap.core.Timeline | null>(null)
  const nodTweenRef = useRef<gsap.core.Tween | null>(null)

  const founderGroupRef = useRef<SVGGElement | null>(null)
  const bullGroupRef = useRef<SVGGElement | null>(null)
  const bullHeadRef = useRef<SVGGElement | null>(null)
  const knotGroupRef = useRef<SVGGElement | null>(null)
  const tautRopeRef = useRef<SVGLineElement | null>(null)
  const slackRopeRef = useRef<SVGPathElement | null>(null)
  const dustRefs = useRef<(SVGCircleElement | null)[]>([])
  const barFillRef = useRef<HTMLDivElement | null>(null)

  const emailLinkRef = useRef<HTMLAnchorElement | null>(null)
  const linkedinLinkRef = useRef<HTMLAnchorElement | null>(null)

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const [resolving, setResolving] = useState(false)
  const [resolved, setResolved] = useState(false)
  const resolvedRef = useRef(false)

  const showBullSection = shouldShowBullTugOfWar(investor)
  const contacts = resolveTeamContacts(contact)

  // Scroll-scrubbed reversible tension while unresolved
  useGSAP(
    () => {
      if (!showBullSection || resolvedRef.current) return
      const stage = stageRef.current
      if (!stage) return

      const dust = dustRefs.current.filter(Boolean) as SVGCircleElement[]

      if (prefersReducedMotion) {
        if (knotGroupRef.current) gsap.set(knotGroupRef.current, { x: -12, y: 0 })
        if (founderGroupRef.current) {
          gsap.set(founderGroupRef.current, { rotation: -8, svgOrigin: '140 176' })
        }
        if (bullGroupRef.current) gsap.set(bullGroupRef.current, { x: 0, y: 0 })
        if (bullHeadRef.current) {
          gsap.set(bullHeadRef.current, { rotation: 0, svgOrigin: '472 118' })
        }
        if (tautRopeRef.current) gsap.set(tautRopeRef.current, { opacity: 1 })
        if (slackRopeRef.current) gsap.set(slackRopeRef.current, { opacity: 0 })
        gsap.set(dust, { opacity: 0, scale: 1 })
        if (barFillRef.current) gsap.set(barFillRef.current, { scaleX: 0.52 })
        return
      }

      gsap.set(knotGroupRef.current, { x: 26, y: 0 })
      gsap.set(founderGroupRef.current, { rotation: -5, svgOrigin: '140 176' })
      gsap.set(bullGroupRef.current, { x: 0, y: 0 })
      gsap.set(bullHeadRef.current, { rotation: 0, svgOrigin: '472 118' })
      gsap.set(tautRopeRef.current, { opacity: 1 })
      gsap.set(slackRopeRef.current, { opacity: 0 })
      gsap.set(dust, { opacity: 0, y: 0, scale: 0.7 })
      gsap.set(barFillRef.current, { scaleX: 0.14 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: 'top 85%',
          end: 'bottom 25%',
          scrub: true,
        },
      })

      // Knot shifts toward founder but stops well short (center x=340 -> min 306, founder at x=140..175)
      tl.to(knotGroupRef.current, { x: -34, ease: 'none', duration: 1 }, 0)
      tl.to(founderGroupRef.current, { rotation: -14, ease: 'none', duration: 1 }, 0)
      tl.to(
        bullHeadRef.current,
        {
          keyframes: [
            { rotation: -4, duration: 0.35 },
            { rotation: 3, duration: 0.35 },
            { rotation: -2, duration: 0.3 },
          ],
          ease: 'none',
        },
        0,
      )
      tl.to(
        dust,
        {
          keyframes: [
            { opacity: 0.55, y: -4, scale: 1.05, duration: 0.45 },
            { opacity: 0.25, y: -7, scale: 1.15, duration: 0.55 },
          ],
          stagger: 0.08,
          ease: 'none',
        },
        0,
      )
      // Stalls clearly before completion
      tl.to(barFillRef.current, { scaleX: 0.68, ease: 'none', duration: 1 }, 0)

      scrubTlRef.current = tl

      return () => {
        tl.scrollTrigger?.kill()
        tl.kill()
        scrubTlRef.current = null
      }
    },
    {
      scope: stageRef,
      dependencies: [showBullSection, prefersReducedMotion],
      revertOnUpdate: true,
    },
  )

  // Focus first revealed contact link once resolved
  useEffect(() => {
    if (!resolved) return
    const frame = window.requestAnimationFrame(() => {
      const target = emailLinkRef.current ?? linkedinLinkRef.current
      target?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [resolved])

  if (!showBullSection) {
    return (
      <section
        aria-label={teamCopy.tugTitle}
        data-testid="team-investor-neutral"
        className="rounded-2xl border border-line bg-[#f2efe8] p-6 sm:p-8"
      >
        <p className="text-base leading-relaxed text-ink">{teamCopy.tugNeutralLine}</p>
      </section>
    )
  }

  const triggerBullNod = () => {
    if (prefersReducedMotion || resolved || !bullHeadRef.current) return
    nodTweenRef.current?.kill()
    nodTweenRef.current = gsap.to(bullHeadRef.current, {
      rotation: 7,
      duration: 0.18,
      yoyo: true,
      repeat: 1,
      ease: 'power2.out',
      svgOrigin: '472 118',
    })
  }

  const handleResolveClick = () => {
    if (resolved || resolving) return
    resolvedRef.current = true
    setResolving(true)
    scrubTlRef.current?.scrollTrigger?.kill()
    scrubTlRef.current?.kill()
    scrubTlRef.current = null
    nodTweenRef.current?.kill()

    const dust = dustRefs.current.filter(Boolean) as SVGCircleElement[]

    if (prefersReducedMotion) {
      if (tautRopeRef.current) gsap.set(tautRopeRef.current, { opacity: 0 })
      if (slackRopeRef.current) gsap.set(slackRopeRef.current, { opacity: 1 })
      if (knotGroupRef.current) gsap.set(knotGroupRef.current, { x: -40, y: 12 })
      if (founderGroupRef.current) {
        gsap.set(founderGroupRef.current, { rotation: 0, svgOrigin: '140 176' })
      }
      if (bullGroupRef.current) gsap.set(bullGroupRef.current, { x: -170, y: 0 })
      if (bullHeadRef.current) {
        gsap.set(bullHeadRef.current, { rotation: 0, svgOrigin: '472 118' })
      }
      gsap.set(dust, { opacity: 0 })
      if (barFillRef.current) gsap.set(barFillRef.current, { scaleX: 1 })
      setResolving(false)
      setResolved(true)
      return
    }

    resolveTlRef.current?.kill()
    const tl = gsap.timeline({
      onComplete: () => {
        setResolving(false)
        setResolved(true)
      },
    })

    tl.to(tautRopeRef.current, { opacity: 0, duration: 0.25, ease: 'power1.out' }, 0)
    tl.to(slackRopeRef.current, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0.1)
    tl.to(knotGroupRef.current, { x: -40, y: 12, duration: 0.55, ease: 'power2.out' }, 0.05)
    tl.to(
      founderGroupRef.current,
      { rotation: 0, svgOrigin: '140 176', duration: 0.5, ease: 'power2.out' },
      0.05,
    )
    tl.to(dust, { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0)
    tl.to(
      bullHeadRef.current,
      { rotation: 5, svgOrigin: '472 118', duration: 0.2, yoyo: true, repeat: 1 },
      0.1,
    )
    tl.to(
      bullGroupRef.current,
      {
        x: -170,
        duration: 1.1,
        ease: 'power2.inOut',
        keyframes: [
          { y: -5, duration: 0.27 },
          { y: 0, duration: 0.27 },
          { y: -4, duration: 0.27 },
          { y: 0, duration: 0.29 },
        ],
      },
      0.15,
    )
    tl.to(barFillRef.current, { scaleX: 1, duration: 1.25, ease: 'power2.out' }, 0.1)

    resolveTlRef.current = tl
  }

  return (
    <section
      ref={stageRef}
      aria-labelledby={headingId}
      data-testid="team-tug-of-war"
      className="rounded-2xl border border-stage-ink/15 bg-stage p-6 text-stage-ink sm:p-8 lg:p-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={headingId}
          className="font-sans text-xl font-semibold tracking-tight text-stage-ink sm:text-2xl"
        >
          {teamCopy.tugTitle}
        </h2>

        <button
          type="button"
          data-testid="tug-bull-tag"
          onMouseEnter={triggerBullNod}
          onFocus={triggerBullNod}
          aria-label={investor.name}
          className="mono-label inline-flex min-h-8 items-center rounded-full border border-stage-ink/30 bg-[#141822] px-3 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
        >
          {investor.name}
        </button>
      </div>

      <p className="visually-hidden">{teamCopy.tugAnimationDescription}</p>

      {/* Monochrome geometric stage SVG (no green/red, no logos, no tickers) */}
      <div className="mt-6 rounded-xl border border-stage-ink/15 bg-[#0e1118] p-3 sm:p-5">
        <svg
          viewBox="0 0 680 210"
          aria-hidden="true"
          data-testid="tug-svg"
          className="block h-auto w-full text-stage-ink"
          fill="none"
        >
          {/* Ground & faint centre marker */}
          <line
            x1="36"
            y1="180"
            x2="644"
            y2="180"
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="340"
            y1="44"
            x2="340"
            y2="186"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />

          {/* Taut rope vs Slack rope (opacity-swapped cleanly) */}
          <line
            ref={tautRopeRef}
            x1="168"
            y1="132"
            x2="462"
            y2="132"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            ref={slackRopeRef}
            d="M168 132 Q250 174 316 142"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Centre knot marker */}
          <g ref={knotGroupRef} data-testid="tug-knot">
            <circle
              cx="340"
              cy="132"
              r="6"
              fill="#0B0D12"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <circle cx="340" cy="132" r="2" fill="currentColor" />
          </g>

          {/* Left: simple geometric founder figure */}
          <g ref={founderGroupRef} data-testid="tug-founder">
            {/* Head */}
            <circle cx="142" cy="92" r="13" fill="currentColor" fillOpacity="0.92" />
            {/* Torso */}
            <line
              x1="142"
              y1="106"
              x2="140"
              y2="148"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
            />
            {/* Arms reaching to rope */}
            <path
              d="M142 118 L168 132"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Planted legs */}
            <path
              d="M140 148 L126 178 M140 148 L156 178"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>

          {/* Dust puffs near bull hooves */}
          <g data-testid="tug-dust">
            <circle
              ref={(el) => {
                dustRefs.current[0] = el
              }}
              cx="474"
              cy="176"
              r="3.5"
              fill="currentColor"
            />
            <circle
              ref={(el) => {
                dustRefs.current[1] = el
              }}
              cx="490"
              cy="178"
              r="4.5"
              fill="currentColor"
            />
            <circle
              ref={(el) => {
                dustRefs.current[2] = el
              }}
              cx="536"
              cy="177"
              r="3.5"
              fill="currentColor"
            />
          </g>

          {/* Right: friendly geometric bull */}
          <g ref={bullGroupRef} data-testid="tug-bull">
            {/* Tail */}
            <path
              d="M558 118 Q576 112 580 128"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Torso */}
            <rect
              x="478"
              y="104"
              width="82"
              height="46"
              rx="14"
              fill="currentColor"
              fillOpacity="0.9"
            />
            {/* Four legs */}
            <line
              x1="490"
              y1="146"
              x2="486"
              y2="178"
              stroke="currentColor"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <line
              x1="504"
              y1="146"
              x2="504"
              y2="178"
              stroke="currentColor"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <line
              x1="534"
              y1="146"
              x2="534"
              y2="178"
              stroke="currentColor"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <line
              x1="548"
              y1="146"
              x2="552"
              y2="178"
              stroke="currentColor"
              strokeWidth="5.5"
              strokeLinecap="round"
            />

            {/* Head + horns group for nod/shake */}
            <g ref={bullHeadRef}>
              <rect x="448" y="98" width="38" height="34" rx="10" fill="currentColor" />
              {/* Horns */}
              <path
                d="M456 99 Q446 82 458 76 M476 99 Q486 82 474 76"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Friendly eye dot */}
              <circle cx="460" cy="112" r="2.2" fill="#0B0D12" />
              {/* Collar ring */}
              <circle
                cx="462"
                cy="132"
                r="4"
                fill="#0B0D12"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </g>

            {/* Investor label inside canvas near bull */}
            <text
              x="519"
              y="131"
              textAnchor="middle"
              fill="#0B0D12"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
              letterSpacing="1"
            >
              {investor.name}
            </text>
          </g>
        </svg>
      </div>

      {/* Loading-style bar (no percentage text) + CTA + resolved contact buttons */}
      <div className="mt-5 space-y-4">
        <div>
          <div
            aria-hidden="true"
            className="h-2 w-full overflow-hidden rounded-full bg-stage-ink/15"
          >
            <div
              ref={barFillRef}
              data-testid="tug-progress-fill"
              className="h-full w-full origin-left rounded-full bg-stage-ink"
              style={{
                transform: prefersReducedMotion
                  ? resolved
                    ? 'scaleX(1)'
                    : 'scaleX(0.52)'
                  : undefined,
              }}
            />
          </div>
          <p className="mono-label mt-2 text-xs text-stage-ink/80" data-testid="tug-caption">
            {resolved ? teamCopy.tugResolvedCaption : teamCopy.tugBarCaption}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={resolved || resolving}
            aria-disabled={resolved || resolving}
            data-testid="tug-resolve-btn"
            onClick={handleResolveClick}
            className={`inline-flex min-h-11 w-full items-center justify-center rounded-full px-6 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink sm:w-auto ${
              resolved || resolving
                ? 'cursor-default border border-stage-ink/25 bg-[#161b26] text-stage-ink/60'
                : 'cursor-pointer bg-stage-ink text-stage hover:opacity-90'
            }`}
          >
            {resolved ? teamCopy.tugResolvedButtonLabel : teamCopy.tugButtonLabel}
          </button>

          {resolved && contacts.hasAnyContact ? (
            <div className="flex flex-wrap items-center gap-3" data-testid="tug-contact-buttons">
              {contacts.emailHref ? (
                <a
                  ref={emailLinkRef}
                  href={contacts.emailHref}
                  data-testid="team-contact-email"
                  className="inline-flex min-h-11 items-center rounded-full border border-stage-ink bg-stage-ink px-5 py-2.5 text-sm font-medium text-stage hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                >
                  {teamCopy.contactEmailLabel}
                </a>
              ) : null}

              {contacts.linkedinHref ? (
                <a
                  ref={linkedinLinkRef}
                  href={contacts.linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="team-contact-linkedin"
                  className="inline-flex min-h-11 items-center rounded-full border border-stage-ink/40 bg-transparent px-5 py-2.5 text-sm font-medium text-stage-ink hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                >
                  {teamCopy.contactLinkedinLabel}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
