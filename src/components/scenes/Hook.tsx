import { useRef, type CSSProperties } from 'react'
import { ScrollCue } from '@/components/ui/ScrollCue'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { Wordmark } from '@/components/ui/Wordmark'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, useGSAP } from '@/lib/gsap'

interface JourneyNode {
  id: 'apply' | 'underwrite' | 'disburse' | 'repay' | 'default'
  label: string
  pos: number
  isUnderwrite?: boolean
}

const NODES: readonly JourneyNode[] = [
  { id: 'apply', label: 'Apply', pos: 10 },
  { id: 'underwrite', label: 'Underwrite', pos: 35, isUnderwrite: true },
  { id: 'disburse', label: 'Disburse', pos: 55 },
  { id: 'repay', label: 'Repay', pos: 75 },
  { id: 'default', label: 'Default', pos: 92 },
] as const

const LEDGER_STYLE: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(to bottom, transparent 0, transparent 39px, color-mix(in srgb, var(--color-line) 42%, transparent) 39px, color-mix(in srgb, var(--color-line) 42%, transparent) 40px)',
}

const JOURNEY_SR_DESCRIPTION =
  'A loan’s journey from application to default; the underwriting step is highlighted as the moment it could have been avoided.'

export function Hook() {
  const sectionRef = useRef<HTMLElement>(null)
  const prefersReducedMotion = useReducedMotion()

  // Shared headline & reveal refs
  const headingWrapRef = useRef<HTMLDivElement>(null)
  const scrollCueStartRef = useRef<HTMLDivElement>(null)
  const revealWrapRef = useRef<HTMLDivElement>(null)
  const wordmarkTextRef = useRef<HTMLDivElement>(null)
  const wordmarkDotRef = useRef<HTMLSpanElement>(null)
  const sublineRef = useRef<HTMLParagraphElement>(null)
  const scrollCueEndRef = useRef<HTMLDivElement>(null)

  const h1TimelineRef = useRef<gsap.core.Timeline | null>(null)
  const taglineTimelineRef = useRef<gsap.core.Timeline | null>(null)

  // Desktop journey refs (>= 640px)
  const dWrapRef = useRef<HTMLDivElement>(null)
  const dTrackRef = useRef<HTMLDivElement>(null)
  const dSeg1Ref = useRef<SVGLineElement>(null)
  const dSeg2Ref = useRef<SVGLineElement>(null)
  const dDashedRef = useRef<SVGLineElement>(null)
  const dLoanDotRef = useRef<HTMLSpanElement>(null)
  const dUnderwriteAnchorRef = useRef<HTMLDivElement>(null)
  const dRedNodeRef = useRef<HTMLSpanElement>(null)
  const dPulseRingRef = useRef<HTMLSpanElement>(null)
  const dHaloRingRef = useRef<HTMLSpanElement>(null)
  const dMomentRef = useRef<HTMLSpanElement>(null)
  const dDefaultRiskRef = useRef<SVGGElement>(null)
  const dFadeGroupRef = useRef<HTMLDivElement>(null)

  // Mobile journey refs (< 640px)
  const mWrapRef = useRef<HTMLDivElement>(null)
  const mTrackRef = useRef<HTMLDivElement>(null)
  const mSeg1Ref = useRef<SVGLineElement>(null)
  const mSeg2Ref = useRef<SVGLineElement>(null)
  const mDashedRef = useRef<SVGLineElement>(null)
  const mLoanDotRef = useRef<HTMLSpanElement>(null)
  const mUnderwriteAnchorRef = useRef<HTMLDivElement>(null)
  const mRedNodeRef = useRef<HTMLSpanElement>(null)
  const mPulseRingRef = useRef<HTMLSpanElement>(null)
  const mHaloRingRef = useRef<HTMLSpanElement>(null)
  const mMomentRef = useRef<HTMLSpanElement>(null)
  const mDefaultRiskRef = useRef<SVGGElement>(null)
  const mFadeGroupRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion || !sectionRef.current) return

      const mm = gsap.matchMedia()

      const buildSceneAnimations = (mode: 'desktop' | 'mobile') => {
        const isDesktop = mode === 'desktop'
        const track = isDesktop ? dTrackRef.current : mTrackRef.current
        const seg1 = isDesktop ? dSeg1Ref.current : mSeg1Ref.current
        const seg2 = isDesktop ? dSeg2Ref.current : mSeg2Ref.current
        const dashed = isDesktop ? dDashedRef.current : mDashedRef.current
        const loanDot = isDesktop ? dLoanDotRef.current : mLoanDotRef.current
        const underwriteAnchor = isDesktop
          ? dUnderwriteAnchorRef.current
          : mUnderwriteAnchorRef.current
        const redNode = isDesktop ? dRedNodeRef.current : mRedNodeRef.current
        const pulseRing = isDesktop ? dPulseRingRef.current : mPulseRingRef.current
        const haloRing = isDesktop ? dHaloRingRef.current : mHaloRingRef.current
        const momentCaption = isDesktop ? dMomentRef.current : mMomentRef.current
        const defaultRisk = isDesktop ? dDefaultRiskRef.current : mDefaultRiskRef.current
        const fadeGroup = isDesktop ? dFadeGroupRef.current : mFadeGroupRef.current

        if (
          !track ||
          !seg1 ||
          !seg2 ||
          !dashed ||
          !loanDot ||
          !underwriteAnchor ||
          !redNode ||
          !pulseRing ||
          !haloRing ||
          !momentCaption ||
          !defaultRisk ||
          !fadeGroup ||
          !headingWrapRef.current ||
          !scrollCueStartRef.current ||
          !revealWrapRef.current ||
          !wordmarkTextRef.current ||
          !wordmarkDotRef.current ||
          !sublineRef.current ||
          !scrollCueEndRef.current
        ) {
          return
        }

        const getTravelOffset = (pctFromApply: number) => {
          const span = isDesktop ? track.clientWidth : track.clientHeight
          return span * pctFromApply
        }

        const getMorphTarget = () => {
          const fromRect = underwriteAnchor.getBoundingClientRect()
          const toRect = wordmarkDotRef.current!.getBoundingClientRect()
          const fromCx = fromRect.left + fromRect.width / 2
          const fromCy = fromRect.top + fromRect.height / 2
          const toCx = toRect.left + toRect.width / 2
          const toCy = toRect.top + toRect.height / 2
          const baseSize = underwriteAnchor.offsetWidth || 14

          return {
            x: toCx - fromCx,
            y: toCy - fromCy,
            scale: toRect.width / baseSize,
          }
        }

        // Baseline visual states
        gsap.set(seg1, { drawSVG: '0% 0%' })
        gsap.set(seg2, { drawSVG: '0% 0%' })
        gsap.set(dashed, { opacity: 0.7 })
        gsap.set(loanDot, { x: 0, y: 0, opacity: 1 })
        gsap.set(redNode, { x: 0, y: 0, scale: 1, opacity: 1 })
        gsap.set(pulseRing, { scale: 1, opacity: 0 })
        gsap.set(haloRing, { scale: 1, opacity: 0 })
        gsap.set(momentCaption, { opacity: 0, y: 6 })
        gsap.set(defaultRisk, { opacity: 0, scale: 0.65, transformOrigin: 'center center' })
        gsap.set(fadeGroup, { opacity: 1 })
        gsap.set(headingWrapRef.current, { opacity: 1 })
        gsap.set(scrollCueStartRef.current, { opacity: 0, y: 8 })
        gsap.set(revealWrapRef.current, { opacity: 1 })
        gsap.set(wordmarkTextRef.current, { opacity: 0 })
        gsap.set(wordmarkDotRef.current, { opacity: 0 })
        gsap.set(sublineRef.current, { opacity: 0, y: 12 })
        gsap.set(scrollCueEndRef.current, { opacity: 0, y: 8 })
        taglineTimelineRef.current?.progress(0)

        // Gentle idle pulse on Underwrite node after intro draws to it
        const idlePulse = gsap.fromTo(
          pulseRing,
          { scale: 1, opacity: 0.7 },
          {
            scale: 2.35,
            opacity: 0,
            duration: 1.6,
            repeat: -1,
            ease: 'power1.out',
            paused: true,
          },
        )

        // Master intro timeline (~2.5s, plays once on mount)
        const h1Proxy = { p: 0 }
        const introTl = gsap.timeline({
          defaults: { overwrite: 'auto' },
          onComplete: () => {
            if (scrollTl.scrollTrigger && scrollTl.scrollTrigger.progress === 0) {
              idlePulse.play(0)
            }
          },
        })

        introTl
          .to(
            h1Proxy,
            {
              p: 1,
              duration: 1.35,
              ease: 'none',
              onUpdate: () => {
                h1TimelineRef.current?.progress(h1Proxy.p)
              },
            },
            0,
          )
          .fromTo(
            seg1,
            { drawSVG: '0% 0%' },
            { drawSVG: '0% 100%', duration: 1.65, ease: 'power2.inOut' },
            0.25,
          )
          .fromTo(
            loanDot,
            isDesktop ? { x: 0 } : { y: 0 },
            isDesktop
              ? { x: () => getTravelOffset(0.25), duration: 1.65, ease: 'power2.inOut' }
              : { y: () => getTravelOffset(0.25), duration: 1.65, ease: 'power2.inOut' },
            0.25,
          )
          .fromTo(
            pulseRing,
            { scale: 0.85, opacity: 0 },
            { scale: 1.6, opacity: 0.55, duration: 0.35, ease: 'power2.out' },
            1.85,
          )
          .to(
            scrollCueStartRef.current,
            { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
            2.05,
          )

        // Master scrubbed timeline (pinned ~300svh, Beats 1-3 = 0-3 / 3-6 / 6-10)
        const getHeaderOffset = () => {
          const header = document.querySelector('header')
          return header ? Math.round(header.getBoundingClientRect().height) : 0
        }

        const taglineProxy = { p: 0 }
        const scrollTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: () => `top ${getHeaderOffset()}px`,
            end: '+=300%',
            pin: true,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (self.progress > 0.002) {
                if (introTl.progress() < 1) {
                  introTl.progress(1)
                }
                if (idlePulse.isActive()) {
                  idlePulse.pause(0)
                  gsap.set(pulseRing, { opacity: 0 })
                }
              } else if (introTl.progress() === 1) {
                idlePulse.play()
              }
            },
            onRefresh: () => {
              // Ensure tagline split reflects scrubbed progress after font load or resize
              taglineTimelineRef.current?.progress(taglineProxy.p)
              if (introTl.progress() === 1) {
                h1TimelineRef.current?.progress(1)
              }
            },
          },
        })

        // BEAT 1 (0 - 30%): Disburse -> Repay -> Default, headline dims
        scrollTl
          .to(scrollCueStartRef.current, { opacity: 0, y: -6, duration: 0.6, ease: 'none' }, 0)
          .to(pulseRing, { opacity: 0, duration: 0.4, ease: 'none' }, 0)
          .to(headingWrapRef.current, { opacity: 0.35, duration: 1.8, ease: 'none' }, 0)
          .fromTo(
            seg2,
            { drawSVG: '0% 0%' },
            { drawSVG: '0% 100%', duration: 2.5, ease: 'none' },
            0.15,
          )
          .fromTo(
            loanDot,
            isDesktop ? { x: () => getTravelOffset(0.25) } : { y: () => getTravelOffset(0.25) },
            isDesktop
              ? { x: () => getTravelOffset(0.82), duration: 2.5, ease: 'none' }
              : { y: () => getTravelOffset(0.82), duration: 2.5, ease: 'none' },
            0.15,
          )
          .to(defaultRisk, { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }, 2.45)

        // BEAT 2 (30 - 60%): Rewind to Underwrite, node grows, "the moment" appears
        scrollTl
          .to(defaultRisk, { opacity: 0, scale: 0.65, duration: 0.5, ease: 'none' }, 3.0)
          .to(seg2, { drawSVG: '0% 0%', duration: 2.1, ease: 'none' }, 3.2)
          .to(
            loanDot,
            isDesktop
              ? { x: () => getTravelOffset(0.25), duration: 2.1, ease: 'none' }
              : { y: () => getTravelOffset(0.25), duration: 2.1, ease: 'none' },
            3.2,
          )
          .to(redNode, { scale: 2.8, duration: 1.0, ease: 'power2.out' }, 4.9)
          .to(haloRing, { opacity: 0.65, scale: 4.0, duration: 1.0, ease: 'power2.out' }, 4.9)
          .to(momentCaption, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 5.2)

        // BEAT 3 (60 - 100%): Fade all else, morph red node -> wordmark coral dot, reveal tagline + subline + See how
        scrollTl
          .to(headingWrapRef.current, { opacity: 0, duration: 0.9, ease: 'none' }, 6.0)
          .to(fadeGroup, { opacity: 0, duration: 0.9, ease: 'none' }, 6.0)
          .to(haloRing, { opacity: 0, scale: 2.2, duration: 0.7, ease: 'none' }, 6.0)
          .to(momentCaption, { opacity: 0, y: -4, duration: 0.7, ease: 'none' }, 6.0)
          .to(
            redNode,
            {
              x: () => getMorphTarget().x,
              y: () => getMorphTarget().y,
              scale: () => getMorphTarget().scale,
              duration: 1.6,
              ease: 'power2.inOut',
            },
            6.3,
          )
          .to(wordmarkTextRef.current, { opacity: 1, duration: 0.7, ease: 'power2.out' }, 7.5)
          .to(
            taglineProxy,
            {
              p: 1,
              duration: 1.1,
              ease: 'none',
              onUpdate: () => {
                taglineTimelineRef.current?.progress(taglineProxy.p)
              },
            },
            8.1,
          )
          .to(sublineRef.current, { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out' }, 9.0)
          .to(
            scrollCueEndRef.current,
            { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
            9.45,
          )

        return () => {
          idlePulse.kill()
          introTl.kill()
          scrollTl.kill()
        }
      }

      mm.add('(min-width: 640px)', () => buildSceneAnimations('desktop'))
      mm.add('(max-width: 639px)', () => buildSceneAnimations('mobile'))

      return () => {
        mm.revert()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  if (prefersReducedMotion) {
    return (
      <section
        ref={sectionRef}
        id="hook"
        data-scene-id="hook"
        aria-labelledby="hook-heading"
        style={LEDGER_STYLE}
        className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-x-clip border-b border-line bg-paper px-5 pt-24 pb-12 text-ink sm:px-8 md:px-12"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-12">
          <h1 id="hook-heading" className="headline-xl text-[clamp(2rem,7.2vw,5.75rem)]">
            Every bad loan had a moment it could’ve been{' '}
            <span className="whitespace-nowrap">
              <span className="accent-word">avoided</span>.
            </span>
          </h1>

          {/* Accessible summary for decorative journey graphic */}
          <p className="visually-hidden">{JOURNEY_SR_DESCRIPTION}</p>

          {/* Static Journey: Desktop Horizontal */}
          <div aria-hidden="true" className="hidden w-[80vw] max-w-6xl self-center sm:block">
            <div className="relative aspect-[10/1] w-full">
              <svg viewBox="0 0 1000 100" className="block h-full w-full overflow-visible">
                <line
                  x1="100"
                  y1="50"
                  x2="920"
                  y2="50"
                  stroke="var(--color-muted)"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <line
                  x1="100"
                  y1="50"
                  x2="350"
                  y2="50"
                  stroke="var(--color-ink)"
                  strokeWidth="2.5"
                />
                {NODES.filter((n) => !n.isUnderwrite).map((node) => (
                  <circle
                    key={node.id}
                    cx={node.pos * 10}
                    cy="50"
                    r="5"
                    fill="var(--color-muted)"
                  />
                ))}
              </svg>

              <div
                style={{ left: '35%', top: '50%' }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              >
                <span className="block h-5 w-5 rounded-full bg-risk ring-8 ring-risk/20" />
                <span className="mono-label absolute left-8 top-1/2 -translate-y-1/2 whitespace-nowrap text-risk">
                  the moment
                </span>
              </div>
            </div>

            <div className="relative mt-2 h-7 w-full">
              {NODES.map((node) => (
                <span
                  key={node.id}
                  style={{ left: `${node.pos}%` }}
                  className={`mono-label absolute top-0 -translate-x-1/2 whitespace-nowrap ${
                    node.isUnderwrite ? 'text-risk' : 'text-muted'
                  }`}
                >
                  {node.label}
                </span>
              ))}
            </div>
          </div>

          {/* Static Journey: Mobile Vertical */}
          <div
            aria-hidden="true"
            className="relative mx-auto flex w-full max-w-xs items-center sm:hidden"
          >
            <div className="relative h-[280px] w-[42px] shrink-0">
              <svg viewBox="0 0 60 400" className="block h-full w-full overflow-visible">
                <line
                  x1="30"
                  y1="40"
                  x2="30"
                  y2="368"
                  stroke="var(--color-muted)"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <line
                  x1="30"
                  y1="40"
                  x2="30"
                  y2="140"
                  stroke="var(--color-ink)"
                  strokeWidth="2.5"
                />
                {NODES.filter((n) => !n.isUnderwrite).map((node) => (
                  <circle
                    key={node.id}
                    cx="30"
                    cy={node.pos * 4}
                    r="4.5"
                    fill="var(--color-muted)"
                  />
                ))}
              </svg>
              <span
                style={{ left: '50%', top: '35%' }}
                className="absolute block h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-risk ring-6 ring-risk/20"
              />
            </div>

            <div className="relative h-[280px] flex-1">
              {NODES.map((node) => (
                <div
                  key={node.id}
                  style={{ top: `${node.pos}%` }}
                  className="absolute left-3 flex -translate-y-1/2 items-center gap-2.5"
                >
                  <span
                    className={`mono-label whitespace-nowrap ${
                      node.isUnderwrite ? 'text-risk' : 'text-muted'
                    }`}
                  >
                    {node.label}
                  </span>
                  {node.isUnderwrite ? (
                    <span className="mono-label whitespace-nowrap text-[11px] text-risk">
                      · the moment
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* Final Reveal Stack */}
          <div className="flex flex-col items-center text-center">
            <Wordmark size="hero" className="text-[clamp(3.25rem,11vw,8.25rem)]" />
            <p className="mt-4 text-[clamp(1.25rem,2.6vw,2.25rem)] font-semibold tracking-tight text-ink">
              Avoid before it happens.
            </p>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Underwriting, reinvented with AI.
            </p>
            <ScrollCue label="See how" className="mt-8" />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      ref={sectionRef}
      id="hook"
      data-scene-id="hook"
      aria-labelledby="hook-heading"
      style={LEDGER_STYLE}
      className="relative flex h-[calc(100svh-4.25rem)] w-full flex-col justify-between overflow-x-clip border-b border-line bg-paper px-5 pt-8 pb-8 text-ink sm:px-8 sm:pt-12 sm:pb-10 md:px-12"
    >
      {/* Upper Third: H1 Headline */}
      <div ref={headingWrapRef} className="mx-auto w-full max-w-6xl">
        <SplitReveal
          as="h1"
          id="hook-heading"
          trigger="manual"
          text="Every bad loan had a moment it could’ve been avoided."
          duration={0.65}
          stagger={0.045}
          onTimeline={(tl) => {
            h1TimelineRef.current = tl
          }}
          className="headline-xl text-[clamp(2rem,6.8vw,5.5rem)]"
        >
          Every bad loan had a moment it could’ve been{' '}
          <span className="whitespace-nowrap">
            <span className="accent-word">avoided</span>.
          </span>
        </SplitReveal>
      </div>

      {/* Accessible summary for decorative journey graphic */}
      <p className="visually-hidden">{JOURNEY_SR_DESCRIPTION}</p>

      {/* Center Stage: Desktop Horizontal Journey (>= 640px) */}
      <div
        ref={dWrapRef}
        aria-hidden="true"
        className="relative mx-auto hidden w-[80vw] max-w-6xl sm:block"
      >
        <div ref={dTrackRef} className="relative aspect-[10/1] w-full">
          <div ref={dFadeGroupRef} className="absolute inset-0">
            <svg viewBox="0 0 1000 100" className="block h-full w-full overflow-visible">
              {/* Faint dashed base track */}
              <line
                ref={dDashedRef}
                x1="100"
                y1="50"
                x2="920"
                y2="50"
                stroke="var(--color-muted)"
                strokeOpacity="0.35"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              {/* Segment 1: Apply -> Underwrite */}
              <line
                ref={dSeg1Ref}
                x1="100"
                y1="50"
                x2="350"
                y2="50"
                stroke="var(--color-ink)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Segment 2: Underwrite -> Default */}
              <line
                ref={dSeg2Ref}
                x1="350"
                y1="50"
                x2="920"
                y2="50"
                stroke="var(--color-muted)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Non-Underwrite Nodes */}
              {NODES.filter((n) => !n.isUnderwrite).map((node) => (
                <circle key={node.id} cx={node.pos * 10} cy="50" r="5" fill="var(--color-muted)" />
              ))}
              {/* Default risk-red node + small cross */}
              <g ref={dDefaultRiskRef}>
                <circle cx="920" cy="50" r="8.5" fill="var(--color-risk)" />
                <path
                  d="M916.5 46.5 L923.5 53.5 M923.5 46.5 L916.5 53.5"
                  stroke="var(--color-paper)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </g>
            </svg>

            {/* Travelling loan dot (starts at Apply 10%) */}
            <span
              ref={dLoanDotRef}
              style={{ left: '10%', top: '50%' }}
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink"
            />

            {/* Node labels underneath */}
            <div className="relative mt-2 h-7 w-full">
              {NODES.map((node) => (
                <span
                  key={node.id}
                  style={{ left: `${node.pos}%` }}
                  className={`mono-label absolute top-0 -translate-x-1/2 whitespace-nowrap ${
                    node.isUnderwrite ? 'text-risk' : 'text-muted'
                  }`}
                >
                  {node.label}
                </span>
              ))}
            </div>
          </div>

          {/* Underwrite Red Node + Rings + Caption (outside fadeGroup so redNode survives Beat 3) */}
          <div
            ref={dUnderwriteAnchorRef}
            style={{ left: '35%', top: '50%' }}
            className="pointer-events-none absolute z-20 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2"
          >
            <span
              ref={dPulseRingRef}
              className="absolute inset-0 rounded-full border-2 border-risk"
            />
            <span ref={dHaloRingRef} className="absolute inset-0 rounded-full border border-risk" />
            <span
              ref={dRedNodeRef}
              className="relative z-10 block h-full w-full rounded-full bg-risk"
            />
            <span
              ref={dMomentRef}
              className="mono-label absolute left-8 top-1/2 -translate-y-1/2 whitespace-nowrap text-risk"
            >
              the moment
            </span>
          </div>
        </div>
      </div>

      {/* Center Stage: Mobile Vertical Journey (< 640px) */}
      <div
        ref={mWrapRef}
        aria-hidden="true"
        className="relative mx-auto flex w-full max-w-[300px] items-center sm:hidden"
      >
        <div ref={mTrackRef} className="relative h-[280px] w-[42px] shrink-0">
          <div ref={mFadeGroupRef} className="absolute inset-0">
            <svg viewBox="0 0 60 400" className="block h-full w-full overflow-visible">
              <line
                ref={mDashedRef}
                x1="30"
                y1="40"
                x2="30"
                y2="368"
                stroke="var(--color-muted)"
                strokeOpacity="0.35"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              <line
                ref={mSeg1Ref}
                x1="30"
                y1="40"
                x2="30"
                y2="140"
                stroke="var(--color-ink)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                ref={mSeg2Ref}
                x1="30"
                y1="140"
                x2="30"
                y2="368"
                stroke="var(--color-muted)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {NODES.filter((n) => !n.isUnderwrite).map((node) => (
                <circle key={node.id} cx="30" cy={node.pos * 4} r="4.5" fill="var(--color-muted)" />
              ))}
              <g ref={mDefaultRiskRef}>
                <circle cx="30" cy="368" r="8" fill="var(--color-risk)" />
                <path
                  d="M26.8 364.8 L33.2 371.2 M33.2 364.8 L26.8 371.2"
                  stroke="var(--color-paper)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            </svg>

            <span
              ref={mLoanDotRef}
              style={{ left: '50%', top: '10%' }}
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink"
            />

            {/* Vertical Labels on the right */}
            <div className="pointer-events-none absolute left-12 top-0 h-full w-48">
              {NODES.map((node) => (
                <span
                  key={node.id}
                  style={{ top: `${node.pos}%` }}
                  className={`mono-label absolute left-0 -translate-y-1/2 whitespace-nowrap ${
                    node.isUnderwrite ? 'text-risk' : 'text-muted'
                  }`}
                >
                  {node.label}
                </span>
              ))}
            </div>
          </div>

          {/* Mobile Underwrite Red Node + Rings + Caption */}
          <div
            ref={mUnderwriteAnchorRef}
            style={{ left: '50%', top: '35%' }}
            className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2"
          >
            <span
              ref={mPulseRingRef}
              className="absolute inset-0 rounded-full border-2 border-risk"
            />
            <span ref={mHaloRingRef} className="absolute inset-0 rounded-full border border-risk" />
            <span
              ref={mRedNodeRef}
              className="relative z-10 block h-full w-full rounded-full bg-risk"
            />
            <span
              ref={mMomentRef}
              className="mono-label absolute left-8 top-[calc(100%+0.45rem)] whitespace-nowrap text-[11px] text-risk"
            >
              the moment
            </span>
          </div>
        </div>
      </div>

      {/* Beat 3 Final Reveal Overlay (centered in viewport) */}
      <div
        ref={revealWrapRef}
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center"
      >
        <div ref={wordmarkTextRef} className="opacity-0">
          <Wordmark
            size="hero"
            dotRef={wordmarkDotRef}
            dotClassName="opacity-0"
            className="text-[clamp(3.25rem,11vw,8.25rem)]"
          />
        </div>

        <SplitReveal
          as="p"
          trigger="manual"
          text="Avoid before it happens."
          duration={0.55}
          stagger={0.05}
          onTimeline={(tl) => {
            taglineTimelineRef.current = tl
          }}
          className="mt-4 text-[clamp(1.25rem,3vw,2.25rem)] font-semibold tracking-tight text-ink"
        />

        <p ref={sublineRef} className="mt-2 text-sm text-muted opacity-0 sm:text-base">
          Underwriting, reinvented with AI.
        </p>
      </div>

      {/* Bottom Scroll Cues */}
      <div className="relative mx-auto flex h-14 w-full max-w-6xl items-end justify-center">
        <div ref={scrollCueStartRef} className="absolute bottom-0">
          <ScrollCue label="Scroll" />
        </div>
        <div ref={scrollCueEndRef} className="absolute bottom-0 opacity-0">
          <ScrollCue label="See how" />
        </div>
      </div>
    </section>
  )
}
