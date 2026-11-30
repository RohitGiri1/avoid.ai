import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { TugOfWarStage } from '@/components/team/TugOfWarStage'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { site, type SiteConfig } from '@/data/site'
import { teamCopy } from '@/data/teamCopy'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { buildFounderJourney, getFounderInitials, isTodo, isValidSameOriginPhoto } from '@/lib/team'

export interface TeamViewProps {
  siteConfig?: SiteConfig
}

const JOURNEY_LINE_LENGTH = 360

export function TeamView({ siteConfig = site }: TeamViewProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const journeyLineRef = useRef<SVGLineElement | null>(null)
  const journeyNodeRefs = useRef<(HTMLLIElement | null)[]>([])
  const nowDotRef = useRef<HTMLSpanElement | null>(null)
  const cofounderQRef = useRef<HTMLSpanElement | null>(null)

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const [photoError, setPhotoError] = useState(false)

  const { founder, cofounderSlot, investor, contact } = siteConfig
  const journey = buildFounderJourney(founder, teamCopy.nowNodeText, teamCopy.nowPeriod)

  const showName = !isTodo(founder.name)
  const showTitle = !isTodo(founder.title)
  const showOneLiner = !isTodo(founder.oneLiner)
  const showPhoto = isValidSameOriginPhoto(founder.photo) && !photoError
  const initials = getFounderInitials(founder.name)

  useGSAP(
    () => {
      const container = sectionRef.current
      if (!container) return

      const line = journeyLineRef.current
      const nodes = journeyNodeRefs.current.filter(Boolean) as HTMLLIElement[]

      if (prefersReducedMotion) {
        if (line) {
          gsap.set(line, { strokeDasharray: JOURNEY_LINE_LENGTH, strokeDashoffset: 0 })
        }
        gsap.set(nodes, { opacity: 1, y: 0 })
        if (nowDotRef.current) gsap.set(nowDotRef.current, { scale: 1, opacity: 1 })
        if (cofounderQRef.current) gsap.set(cofounderQRef.current, { scale: 1, opacity: 1 })
        return
      }

      if (line) {
        gsap.set(line, {
          strokeDasharray: JOURNEY_LINE_LENGTH,
          strokeDashoffset: JOURNEY_LINE_LENGTH,
        })
      }
      gsap.set(nodes, { opacity: 0, y: 10 })

      const entryTrigger = ScrollTrigger.create({
        trigger: container,
        start: 'top 78%',
        once: true,
        onEnter: () => {
          if (line) {
            gsap.to(line, {
              strokeDashoffset: 0,
              duration: 0.7,
              ease: 'power2.out',
            })
          }
          gsap.to(nodes, {
            opacity: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.08,
            ease: 'power2.out',
          })
        },
      })

      const pulses: gsap.core.Tween[] = []
      if (nowDotRef.current) {
        pulses.push(
          gsap.to(nowDotRef.current, {
            scale: 1.32,
            opacity: 0.62,
            duration: 1.25,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }),
        )
      }
      if (cofounderQRef.current) {
        pulses.push(
          gsap.to(cofounderQRef.current, {
            scale: 1.07,
            opacity: 0.78,
            duration: 1.5,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }),
        )
      }

      return () => {
        entryTrigger.kill()
        for (const p of pulses) p.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <div
      ref={sectionRef}
      data-testid="team-page"
      className="mx-auto w-full max-w-6xl bg-paper px-5 py-16 text-ink sm:px-8 md:py-24"
    >
      {/* Back link + Header */}
      <div>
        <Link
          to="/"
          className="mono-label inline-flex min-h-10 items-center gap-1.5 text-xs text-ink underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span aria-hidden="true">←</span>
          <span>{teamCopy.backToStory}</span>
        </Link>

        <div className="mt-6 max-w-4xl">
          <SplitReveal
            as="h1"
            id={headingId}
            trigger="mount"
            text={`${teamCopy.pageTitlePrefix}${teamCopy.pageTitleAccent}${teamCopy.pageTitleSuffix}`}
            duration={0.6}
            stagger={0.045}
            className="headline-lg text-ink"
          >
            {teamCopy.pageTitlePrefix}
            <span className="font-serif italic text-ink">{teamCopy.pageTitleAccent}</span>
            {teamCopy.pageTitleSuffix}
          </SplitReveal>

          <p className="mt-3 text-base leading-relaxed text-ink/80 sm:text-lg">
            {teamCopy.pageSubline}
          </p>
        </div>
      </div>

      {/* Founder Card + Co-founder Slot paired equal-height row */}
      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
        {/* Founder card (Photo/Avatar + Journey) */}
        <section
          aria-label={teamCopy.founderSectionLabel}
          data-testid="founder-card"
          className="flex flex-col justify-between rounded-2xl border border-line bg-[#f2efe8] p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[120px_1fr] sm:items-start">
            {/* Photo or initials avatar */}
            <div className="flex flex-col items-start gap-3">
              {showPhoto ? (
                <img
                  src={founder.photo}
                  alt={founder.photoAlt}
                  width={120}
                  height={120}
                  loading="lazy"
                  decoding="async"
                  onError={() => setPhotoError(true)}
                  className="h-[120px] w-[120px] rounded-[var(--radius-card)] border border-line object-cover"
                />
              ) : (
                <div
                  role="img"
                  aria-label={founder.photoAlt}
                  data-testid="founder-avatar-fallback"
                  className="flex h-[120px] w-[120px] items-center justify-center rounded-[var(--radius-card)] border border-line bg-paper font-sans text-3xl font-semibold tracking-tight text-ink"
                >
                  {initials}
                </div>
              )}

              <div>
                <p className="mono-label text-[0.625rem] text-ink/70">
                  {teamCopy.founderSectionLabel}
                </p>
                {showName ? (
                  <h2 className="mt-1 font-sans text-lg font-semibold leading-tight text-ink">
                    {founder.name}
                  </h2>
                ) : null}
                {showTitle ? <p className="mt-0.5 text-xs text-ink/80">{founder.title}</p> : null}
                {showOneLiner ? (
                  <p className="mt-2 text-xs leading-relaxed text-ink/85">{founder.oneLiner}</p>
                ) : null}
              </div>
            </div>

            {/* Vertical Journey */}
            <div>
              <h2 className="mono-label text-xs text-ink/75">{teamCopy.journeyTitle}</h2>

              <div className="relative mt-4 pl-6">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 8 360"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute top-2 bottom-2 left-1.5 h-[calc(100%-16px)] w-2"
                >
                  <line
                    ref={journeyLineRef}
                    x1="4"
                    y1="0"
                    x2="4"
                    y2="360"
                    stroke="#0e0e10"
                    strokeOpacity="0.3"
                    strokeWidth="2"
                  />
                </svg>

                <ol className="space-y-4" data-testid="founder-journey-list">
                  {journey.nodes.map((node, index) => (
                    <li
                      key={node.id}
                      ref={(el) => {
                        journeyNodeRefs.current[index] = el
                      }}
                      data-testid={`journey-node-${node.id}`}
                      data-node-category={node.category}
                      className="relative"
                    >
                      {node.isNow ? (
                        <span
                          ref={nowDotRef}
                          aria-hidden="true"
                          className="absolute top-1.5 -left-[22px] inline-block h-2.5 w-2.5 rounded-full bg-risk"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 -left-[21px] inline-block h-2 w-2 rounded-full bg-ink"
                        />
                      )}

                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="mono-label text-[0.6875rem] text-ink/70">
                          {node.period}
                        </span>
                        {node.category !== 'now' ? (
                          <span className="mono-label rounded border border-line bg-paper px-1.5 py-0.5 text-[0.58rem] text-ink/75">
                            {node.category === 'education'
                              ? teamCopy.educationLabel
                              : teamCopy.experienceLabel}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-0.5 text-sm font-semibold text-ink">{node.title}</p>
                      {node.org ? <p className="text-xs text-ink/80">{node.org}</p> : null}
                      {node.note ? (
                        <p className="mt-1 text-xs leading-relaxed text-ink/75">{node.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>

              {journey.showStory ? (
                <p
                  data-testid="founder-story"
                  className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-ink/85"
                >
                  {founder.story}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {/* Co-founder slot card */}
        <section
          aria-label={teamCopy.cofounderSectionTitle}
          data-testid="cofounder-card"
          className="flex flex-col justify-between rounded-2xl border border-line bg-paper p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[120px_1fr] sm:items-start">
            {/* Soft flat silhouette + pulsing "?" */}
            <div className="relative flex h-[120px] w-[120px] items-center justify-center rounded-[var(--radius-card)] border border-line bg-[#f2efe8]">
              <svg
                viewBox="0 0 120 120"
                aria-hidden="true"
                className="h-full w-full text-ink/10"
                fill="currentColor"
              >
                <circle cx="60" cy="40" r="18" />
                <path d="M26 108c0-20 15-34 34-34s34 14 34 34H26z" />
              </svg>
              <span
                ref={cofounderQRef}
                aria-hidden="true"
                className="absolute font-sans text-4xl font-bold text-ink"
              >
                {cofounderSlot.label}
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="mono-label text-xs text-ink/75">{teamCopy.cofounderSectionTitle}</h2>
                <span className="mono-label rounded-full border border-line bg-[#f2efe8] px-2.5 py-0.5 text-[0.625rem] text-ink">
                  {cofounderSlot.tag}
                </span>
              </div>

              <p className="mt-3 text-base font-medium leading-snug text-ink">
                {cofounderSlot.subtitle}
              </p>

              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {cofounderSlot.lookingFor.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm leading-snug text-ink/85"
                  >
                    <span aria-hidden="true" className="font-mono text-xs text-ink/70">
                      —
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Tug of War OR Neutral Investor line */}
      <div className="mt-10">
        <TugOfWarStage investor={investor} contact={contact} />
      </div>

      {/* Team page footer links */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-sm text-ink/80">
        <p>{teamCopy.footerLine}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            to="/"
            className="font-medium text-ink underline underline-offset-4 hover:opacity-80"
          >
            {teamCopy.footerStoryLink}
          </Link>
          <Link
            to="/demo/underwriting"
            className="font-medium text-ink underline underline-offset-4 hover:opacity-80"
          >
            {teamCopy.footerDemoLink}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function Team() {
  return <TeamView siteConfig={site} />
}
