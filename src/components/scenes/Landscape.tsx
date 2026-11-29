import { useId, useRef } from 'react'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { getClaim } from '@/data/claims'
import { existingVendors, landscapeBets, landscapeCopy } from '@/data/landscape'
import type { ValidationStepId } from '@/data/validation'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

export interface LandscapeProps {
  onSelectValidationStep?: (stepId: ValidationStepId) => void
}

const CONNECTOR_LENGTH = 260

export function Landscape({ onSelectValidationStep }: LandscapeProps) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const connectorPathRef = useRef<SVGPathElement | null>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return

      const cards = cardRefs.current.filter(Boolean) as HTMLDivElement[]
      const path = connectorPathRef.current

      if (prefersReducedMotion) {
        gsap.set(cards, { opacity: 1, y: 0 })
        if (path) {
          gsap.set(path, { strokeDasharray: CONNECTOR_LENGTH, strokeDashoffset: 0 })
        }
        return
      }

      gsap.set(cards, { opacity: 0, y: 16 })
      if (path) {
        gsap.set(path, {
          strokeDasharray: CONNECTOR_LENGTH,
          strokeDashoffset: CONNECTOR_LENGTH,
        })
      }

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 72%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)
          gsap.to(cards, {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.06,
            ease: 'power2.out',
          })
          if (path) {
            gsap.to(path, {
              strokeDashoffset: 0,
              duration: 0.65,
              ease: 'power2.out',
            })
          }
        },
      })

      return () => {
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  return (
    <section
      ref={sectionRef}
      id="landscape"
      data-scene-id="landscape"
      aria-labelledby={headingId}
      className="flex min-h-screen w-full flex-col justify-center border-b border-line bg-paper px-5 py-20 text-ink sm:px-8 md:px-12 md:py-24 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="mono-label text-ink/70">{landscapeCopy.cornerLabel}</p>

        <div className="mt-4 max-w-4xl">
          <SplitReveal
            as="h2"
            id={headingId}
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text={`${landscapeCopy.headlinePrefix}${landscapeCopy.headlineAccent}${landscapeCopy.headlineSuffix}`}
            duration={0.6}
            stagger={0.045}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg text-ink"
          >
            {landscapeCopy.headlinePrefix}
            <span className="font-serif italic text-ink">{landscapeCopy.headlineAccent}</span>
            {landscapeCopy.headlineSuffix}
          </SplitReveal>

          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/80">
            {landscapeCopy.subline}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-4">
          {/* Left: What exists today (3 text-only cited vendor cards) */}
          <div className="space-y-4 lg:col-span-5" data-testid="landscape-existing">
            <h3 className="mono-label text-xs text-ink/75">{landscapeCopy.leftTitle}</h3>

            {existingVendors.map((vendor, index) => (
              <div
                key={vendor.id}
                ref={(el) => {
                  cardRefs.current[index] = el
                }}
                data-testid={`landscape-vendor-${vendor.id}`}
                className="rounded-2xl border border-line bg-[#f2efe8] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-sans text-lg font-semibold tracking-tight text-ink">
                    {vendor.name}
                  </h4>
                  <span className="mono-label rounded-full border border-line bg-paper px-2.5 py-0.5 text-[0.625rem] text-ink/80">
                    {vendor.tag}
                  </span>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-ink/85">{vendor.summary}</p>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3.5">
                  {vendor.chips.map((chip) => (
                    <StatChip
                      key={chip.claimId}
                      label={chip.label}
                      claim={getClaim(chip.claimId)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Decorative desktop connector between columns */}
          <div
            aria-hidden="true"
            className="hidden h-full items-center justify-center pt-20 lg:col-span-1 lg:flex"
          >
            <svg viewBox="0 0 40 280" className="h-64 w-10 text-ink/30" fill="none">
              <path
                ref={connectorPathRef}
                d="M20 10 L20 270"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="20" cy="10" r="3" fill="currentColor" />
              <circle cx="20" cy="270" r="3" fill="currentColor" />
            </svg>
          </div>

          {/* Right: Our bets (5 hypotheses linking to validation steps) */}
          <div className="space-y-4 lg:col-span-6" data-testid="landscape-bets">
            <h3 className="mono-label text-xs text-ink/75">{landscapeCopy.rightTitle}</h3>

            {landscapeBets.map((bet, idx) => (
              <div
                key={bet.id}
                ref={(el) => {
                  cardRefs.current[existingVendors.length + idx] = el
                }}
                data-testid={`landscape-bet-${bet.id}`}
                className="rounded-2xl border border-line bg-paper p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-sans text-lg font-semibold tracking-tight text-ink">
                    {bet.title}
                  </h4>
                  <span className="mono-label inline-flex shrink-0 items-center gap-1.5 rounded-full border border-caution bg-caution/15 px-2.5 py-0.5 text-[0.625rem] text-ink">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-caution" />
                    {landscapeCopy.hypothesisBadge}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-ink/85">{bet.body}</p>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <button
                    type="button"
                    data-testid={`bet-test-link-${bet.id}`}
                    data-test-step={bet.test}
                    onClick={() => onSelectValidationStep?.(bet.test)}
                    className="mono-label inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-[#f2efe8] px-3.5 py-1 text-[0.6875rem] text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <span>{landscapeCopy.howWeTestLabel}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 space-y-2 border-t border-line pt-5">
          <p className="text-sm font-medium text-ink">{landscapeCopy.footer}</p>
          <p className="text-xs leading-relaxed text-ink/75" data-testid="landscape-disclaimer">
            {landscapeCopy.disclaimer}
          </p>
        </div>
      </div>
    </section>
  )
}
