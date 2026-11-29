import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { getClaim } from '@/data/claims'
import {
  gates,
  getGateIntoPhase,
  ladderCopy,
  phases,
  STATUS_LABELS,
  type LadderPhase,
} from '@/data/ladder'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

function PhaseGlyph({ id }: { id: LadderPhase['id'] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 text-ink/80"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'underwrite' ? (
        <>
          <rect x="4" y="3" width="14" height="18" rx="2" />
          <path d="M8 8h6M8 12h6M8 16h3" />
        </>
      ) : null}
      {id === 'comply' ? (
        <>
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 9.8-4-1.6-7-5.3-7-9.8V6l7-3z" />
          <path d="M9 12h6" />
        </>
      ) : null}
      {id === 'monitor' ? (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M7 13h2.5l1.8-3.5 2 6 1.7-2.5H17" />
        </>
      ) : null}
      {id === 'collect' ? (
        <>
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" />
          <path d="M20 4v4.5h-4.5" />
          <path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" />
        </>
      ) : null}
      {id === 'govern' ? (
        <>
          <path d="M12 4v16M5 9h14M7 9l-2 5h4l-2-5zM17 9l-2 5h4l-2-5z" />
        </>
      ) : null}
    </svg>
  )
}

function StatusBadge({
  status,
  pulseRef,
}: {
  status: LadderPhase['status']
  pulseRef?: React.Ref<HTMLSpanElement>
}) {
  if (status === 'building') {
    return (
      <span className="mono-label inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-0.5 text-[0.625rem] text-paper">
        <span
          ref={pulseRef}
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 rounded-full bg-paper"
        />
        {STATUS_LABELS[status]}
      </span>
    )
  }

  if (status === 'concept') {
    return (
      <span className="mono-label inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-0.5 text-[0.625rem] text-ink">
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-caution" />
        {STATUS_LABELS[status]}
      </span>
    )
  }

  return (
    <span className="mono-label inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-0.5 text-[0.625rem] text-ink/75">
      {STATUS_LABELS[status]}
    </span>
  )
}

function PadlockGlyph({
  open,
  shackleRef,
}: {
  open: boolean
  shackleRef?: React.Ref<SVGPathElement>
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="h-4 w-4 text-ink"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        ref={shackleRef}
        d={open ? 'M6.5 9V6.2a3.5 3.5 0 0 1 6.7-1.4' : 'M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9'}
      />
      <rect x="4.5" y="9" width="11" height="8" rx="2" />
      <circle cx="10" cy="13" r="0.9" fill="currentColor" />
    </svg>
  )
}

function PhaseTitle({ name, accent }: { name: string; accent: string }) {
  const prefix = name.endsWith(accent) ? name.slice(0, name.length - accent.length) : `${name} `
  return (
    <>
      <span>{prefix}</span>
      <span className="accent-word font-normal">{accent}</span>
    </>
  )
}

function PhaseDetailContent({ phase, simStage }: { phase: LadderPhase; simStage: number }) {
  const gate = getGateIntoPhase(phase.n)
  const gateOpen = gate ? simStage >= gate.from : false
  const claimsList = phase.claimIds ? phase.claimIds.map((id) => getClaim(id)) : []

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.15fr_1fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="mono-label text-ink/75">Phase {phase.n}</span>
          <StatusBadge status={phase.status} />
          <span className="mono-label text-ink/75">For: {phase.buyer}</span>
        </div>

        <h3 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          <PhaseTitle name={phase.name} accent={phase.accent} />
        </h3>

        <p className="mt-3 text-sm leading-relaxed text-ink sm:text-base">{phase.job}</p>

        <div className="mt-5 border-t border-line pt-4">
          <p className="mono-label text-ink/75">Why it follows</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">{phase.whyFollows}</p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {claimsList.length > 0 ? (
            claimsList.map((claim) => (
              <StatChip
                key={claim.id}
                label={
                  claim.id === 'fraud-directions-2026'
                    ? 'RBI Fraud Directions (Jul 2026)'
                    : 'RBI FREE-AI Report'
                }
                claim={claim}
              />
            ))
          ) : (
            <span className="mono-label rounded-full border border-line bg-paper px-3 py-1 text-[0.6875rem] text-ink/80">
              {ladderCopy.hypothesisBadge}
            </span>
          )}

          {phase.demoReady && phase.demoHref ? (
            <Link
              to={phase.demoHref}
              className="inline-flex min-h-9 items-center rounded-full border border-ink bg-ink px-4 py-1.5 text-xs font-medium text-paper hover:opacity-90"
            >
              {phase.status === 'concept' ? 'Open concept preview' : 'Open demo'}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="mono-label text-ink">Unlocks when</p>
          {gate ? (
            <span className="mono-label text-[0.6875rem] text-ink/75">
              {gateOpen ? ladderCopy.unlockedSimLabel : ladderCopy.lockedSimLabel}
            </span>
          ) : null}
        </div>

        {gate ? (
          <ul className="mt-3 space-y-2.5">
            {gate.criteria.map((criterion) => (
              <li
                key={criterion}
                className="flex items-start gap-2.5 text-sm leading-snug text-ink"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                    gateOpen ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-ink/70'
                  }`}
                >
                  {gateOpen ? '✓' : ''}
                </span>
                <span>
                  {criterion}
                  <span className="sr-only">
                    {gateOpen ? ' — unlocked in simulation' : ' — pending'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm font-medium text-ink">{ladderCopy.phaseOneGateNote}</p>
        )}
      </div>
    </div>
  )
}

export function Ladder() {
  const sectionRef = useRef<HTMLElement>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const sublineRef = useRef<HTMLParagraphElement>(null)
  const pulseDotRef = useRef<HTMLSpanElement>(null)
  const panelInnerRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Desktop staircase SVG & gate refs
  const basePathRef = useRef<SVGPathElement>(null)
  const simSegmentRefs = useRef<(SVGLineElement | null)[]>([])
  const shackleRefs = useRef<(SVGPathElement | null)[]>([])
  const cardItemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const gateNodeRefs = useRef<(HTMLDivElement | null)[]>([])

  const prefersReducedMotion = useReducedMotion()
  const [selectedPhase, setSelectedPhase] = useState<LadderPhase['n']>(1)
  const [mobileOpenPhase, setMobileOpenPhase] = useState<LadderPhase['n'] | null>(1)
  const [simOn, setSimOn] = useState(false)
  const [simStage, setSimStage] = useState(0)

  const simTlRef = useRef<gsap.core.Timeline | null>(null)
  const switchLabelId = useId()
  const baseTabId = useId()

  const activePhase = phases.find((p) => p.n === selectedPhase) ?? phases[0]

  // Entry animation & pulsing dot
  useGSAP(
    () => {
      if (!sectionRef.current) return

      if (prefersReducedMotion) {
        if (sublineRef.current) gsap.set(sublineRef.current, { opacity: 1, y: 0 })
        if (basePathRef.current) gsap.set(basePathRef.current, { drawSVG: '0% 100%' })
        cardItemRefs.current.forEach((el) => {
          if (el) gsap.set(el, { opacity: 1, y: 0 })
        })
        gateNodeRefs.current.forEach((el) => {
          if (el) gsap.set(el, { opacity: 1, scale: 1 })
        })
        if (pulseDotRef.current) gsap.set(pulseDotRef.current, { scale: 1, opacity: 1 })
        return
      }

      // Building-now dot idle pulse
      let dotPulse: gsap.core.Tween | null = null
      if (pulseDotRef.current) {
        dotPulse = gsap.fromTo(
          pulseDotRef.current,
          { scale: 1, opacity: 1 },
          { scale: 1.5, opacity: 0.45, duration: 1.1, repeat: -1, yoyo: true, ease: 'sine.inOut' },
        )
      }

      const mm = gsap.matchMedia()

      mm.add('(min-width: 1100px)', () => {
        const cards = cardItemRefs.current.filter(Boolean) as HTMLButtonElement[]
        const gateNodes = gateNodeRefs.current.filter(Boolean) as HTMLDivElement[]
        const shackles = shackleRefs.current.filter(Boolean) as SVGPathElement[]

        if (sublineRef.current) gsap.set(sublineRef.current, { opacity: 0, y: 10 })
        if (basePathRef.current) gsap.set(basePathRef.current, { drawSVG: '0% 0%' })
        simSegmentRefs.current.forEach((seg) => {
          if (seg) gsap.set(seg, { drawSVG: '0% 0%' })
        })
        gsap.set(cards, { opacity: 0, y: 18 })
        gsap.set(gateNodes, { opacity: 0, scale: 0.75 })
        gsap.set(shackles, { y: -2.5, rotation: -14, transformOrigin: '35% 100%' })

        const entryTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 65%',
            once: true,
          },
          onStart: () => {
            headlineTlRef.current?.play(0)
          },
        })

        if (sublineRef.current) {
          entryTl.to(
            sublineRef.current,
            { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
            0.1,
          )
        }
        if (basePathRef.current) {
          entryTl.to(
            basePathRef.current,
            { drawSVG: '0% 100%', duration: 0.9, ease: 'power2.out' },
            0.1,
          )
        }
        entryTl
          .to(cards, { opacity: 1, y: 0, duration: 0.45, stagger: 0.08, ease: 'power2.out' }, 0.2)
          .to(
            gateNodes,
            { opacity: 1, scale: 1, duration: 0.3, stagger: 0.09, ease: 'back.out(1.6)' },
            0.45,
          )
          .to(
            shackles,
            { y: 0, rotation: 0, duration: 0.25, stagger: 0.11, ease: 'power2.in' },
            0.6,
          )

        return () => entryTl.kill()
      })

      mm.add('(max-width: 1099px)', () => {
        if (sublineRef.current) gsap.set(sublineRef.current, { opacity: 0, y: 10 })
        const mobileEntry = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: 'top 65%',
          once: true,
          onEnter: () => {
            headlineTlRef.current?.play(0)
            if (sublineRef.current) {
              gsap.to(sublineRef.current, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' })
            }
          },
        })
        return () => mobileEntry.kill()
      })

      return () => {
        mm.revert()
        dotPulse?.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  // Panel transition on desktop tab switch
  useGSAP(
    () => {
      if (prefersReducedMotion || !panelInnerRef.current) return
      gsap.fromTo(
        panelInnerRef.current,
        { opacity: 0.35, y: 8 },
        { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform' },
      )
    },
    { scope: sectionRef, dependencies: [selectedPhase, prefersReducedMotion] },
  )

  const handleToggleSim = () => {
    const nextOn = !simOn
    setSimOn(nextOn)

    if (simTlRef.current) {
      simTlRef.current.kill()
      simTlRef.current = null
    }

    if (prefersReducedMotion) {
      const nextStage = nextOn ? 4 : 0
      setSimStage(nextStage)
      simSegmentRefs.current.forEach((seg) => {
        if (seg) gsap.set(seg, { drawSVG: nextOn ? '0% 100%' : '0% 0%' })
      })
      return
    }

    if (nextOn) {
      const tl = gsap.timeline()
      setSimStage(0)
      gates.forEach((gate, idx) => {
        const seg = simSegmentRefs.current[idx]
        const startAt = idx * 0.72
        if (seg) {
          tl.fromTo(
            seg,
            { drawSVG: '0% 0%' },
            { drawSVG: '0% 100%', duration: 0.65, ease: 'power2.inOut' },
            startAt,
          )
        }
        tl.add(() => {
          setSimStage(gate.from)
        }, startAt + 0.15)
      })
      simTlRef.current = tl
    } else {
      const tl = gsap.timeline()
      for (let idx = gates.length - 1; idx >= 0; idx -= 1) {
        const seg = simSegmentRefs.current[idx]
        const startAt = (gates.length - 1 - idx) * 0.12
        if (seg) {
          tl.to(seg, { drawSVG: '0% 0%', duration: 0.22, ease: 'power2.in' }, startAt)
        }
        const stageAfter = idx
        tl.add(() => {
          setSimStage(stageAfter)
        }, startAt + 0.1)
      }
      simTlRef.current = tl
    }
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null
    if (event.key === 'ArrowRight') {
      nextIdx = (idx + 1) % phases.length
    } else if (event.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + phases.length) % phases.length
    } else if (event.key === 'Home') {
      nextIdx = 0
    } else if (event.key === 'End') {
      nextIdx = phases.length - 1
    }

    if (nextIdx !== null) {
      event.preventDefault()
      const targetPhase = phases[nextIdx]
      setSelectedPhase(targetPhase.n)
      tabRefs.current[nextIdx]?.focus()
    }
  }

  return (
    <section
      ref={sectionRef}
      id="ladder"
      data-scene-id="ladder"
      aria-labelledby="ladder-heading"
      className="flex min-h-[100svh] w-full flex-col justify-center border-b border-line bg-paper px-5 py-24 text-ink sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <SplitReveal
              as="h2"
              id="ladder-heading"
              trigger={prefersReducedMotion ? 'mount' : 'manual'}
              text={ladderCopy.headline}
              duration={0.6}
              stagger={0.05}
              onTimeline={(tl) => {
                headlineTlRef.current = tl
              }}
              className="headline-lg"
            >
              One <span className="accent-word">step</span> at a time.
            </SplitReveal>

            <p
              ref={sublineRef}
              className="accent-word mt-2 text-[clamp(1.25rem,2.4vw,1.85rem)] text-ink/85"
            >
              {ladderCopy.subline}
            </p>
          </div>

          <span className="mono-label rounded-full border border-line px-3 py-1 text-[0.6875rem] text-ink/75">
            {ladderCopy.cornerLabel}
          </span>
        </div>

        {/* Simulate the Gates Switch */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={simOn}
            aria-labelledby={switchLabelId}
            onClick={handleToggleSim}
            className="inline-flex min-h-10 cursor-pointer items-center gap-3 rounded-full border border-line bg-paper px-3.5 py-1.5 text-left hover:border-ink"
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                simOn ? 'border-ink bg-ink' : 'border-ink/40 bg-paper'
              }`}
            >
              <span
                className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                  simOn ? 'translate-x-4 bg-paper' : 'translate-x-0.5 bg-ink'
                }`}
              />
            </span>
            <span id={switchLabelId} className="mono-label text-xs text-ink">
              {ladderCopy.simulateLabel}
            </span>
          </button>

          <span className="mono-label rounded-full border border-line bg-paper px-3 py-1 text-[0.6875rem] text-ink/75">
            {ladderCopy.simulateTag}
          </span>
        </div>

        {/* A) DESKTOP STAIRCASE (>= 1100px) */}
        <div className="mt-10 hidden min-[1100px]:block">
          <div className="relative pt-4 pb-2">
            {/* Connecting SVG Staircase Path Behind Cards */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 220"
              className="pointer-events-none absolute inset-x-0 bottom-8 h-[220px] w-full overflow-visible"
              preserveAspectRatio="none"
            >
              <path
                ref={basePathRef}
                d="M 95 170 L 297.5 150 L 500 130 L 702.5 110 L 905 90"
                fill="none"
                stroke="var(--color-line)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {gates.map((gate, idx) => {
                const x1 = 95 + idx * 202.5
                const y1 = 170 - idx * 20
                const x2 = 95 + (idx + 1) * 202.5
                const y2 = 170 - (idx + 1) * 20
                return (
                  <line
                    key={gate.from}
                    ref={(el) => {
                      simSegmentRefs.current[idx] = el
                    }}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="var(--color-ink)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )
              })}
            </svg>

            {/* 4 Gate Lock Nodes Between Cards */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
              {gates.map((gate, idx) => {
                const isOpen = simStage >= gate.from
                const isHighlighted = selectedPhase === gate.to
                const leftPct = 19.625 + idx * 20.25
                const bottomPx = 112 + idx * 20
                return (
                  <div
                    key={gate.from}
                    ref={(el) => {
                      gateNodeRefs.current[idx] = el
                    }}
                    data-gate-id={`gate-${gate.from}-${gate.to}`}
                    data-highlighted={isHighlighted ? 'true' : 'false'}
                    style={{ left: `${leftPct}%`, bottom: `${bottomPx}px` }}
                    className="absolute flex -translate-x-1/2 flex-col items-center"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full border bg-paper transition-transform ${
                        isHighlighted
                          ? 'scale-110 border-ink ring-2 ring-ink/25'
                          : isOpen
                            ? 'border-ink'
                            : 'border-line'
                      }`}
                    >
                      <PadlockGlyph
                        open={isOpen}
                        shackleRef={(el) => {
                          shackleRefs.current[idx] = el
                        }}
                      />
                    </div>
                    {isOpen ? (
                      <span className="mono-label mt-1 whitespace-nowrap rounded-full border border-ink bg-paper px-1.5 py-0.5 text-[0.5625rem] text-ink">
                        {ladderCopy.unlockedSimLabel}
                      </span>
                    ) : null}
                  </div>
                )
              })}
            </div>

            {/* 5 Phase Tab Cards on Staircase */}
            <div
              role="tablist"
              aria-label="Product ladder phases"
              className="relative z-10 grid grid-cols-5 items-end gap-5"
            >
              {phases.map((phase, idx) => {
                const isSelected = selectedPhase === phase.n
                const isBuilding = phase.n === 1
                const isSimulatedLit = simStage >= phase.n - 1
                const tabId = `${baseTabId}-tab-${phase.n}`
                const panelId = `${baseTabId}-panel`

                return (
                  <button
                    key={phase.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el
                      cardItemRefs.current[idx] = el
                    }}
                    id={tabId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={panelId}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setSelectedPhase(phase.n)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    style={{ marginBottom: `${idx * 20}px` }}
                    className={`card-surface flex min-h-[250px] cursor-pointer flex-col justify-between bg-paper p-4 text-left transition-transform ${
                      isBuilding || isSimulatedLit
                        ? 'border-ink text-ink'
                        : 'border-line text-ink/80 hover:border-ink/60'
                    } ${isSelected ? 'ring-2 ring-ink' : ''} ${isBuilding ? 'shadow-md' : ''}`}
                  >
                    <span className="block">
                      <span className="flex items-center justify-between gap-2">
                        <PhaseGlyph id={phase.id} />
                        <span className="mono-label text-[0.6875rem] text-ink/75">
                          Phase {phase.n}
                        </span>
                      </span>

                      <span className="mt-3 block text-lg font-semibold tracking-tight text-ink">
                        <PhaseTitle name={phase.name} accent={phase.accent} />
                      </span>

                      <span className="mt-2 block">
                        <StatusBadge
                          status={phase.status}
                          pulseRef={phase.status === 'building' ? pulseDotRef : undefined}
                        />
                      </span>

                      <span className="mt-3 block text-[14px] leading-snug text-ink/85">
                        {phase.job}
                      </span>
                    </span>

                    <span className="mono-label mt-4 block border-t border-line pt-2.5 text-[0.6875rem] text-ink/75">
                      For: {phase.buyer}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="accent-word mt-4 text-center text-xl text-ink/85">
            {ladderCopy.ladderNote}
          </p>

          {/* B) Shared Detail Tabpanel */}
          <div
            id={`${baseTabId}-panel`}
            role="tabpanel"
            aria-labelledby={`${baseTabId}-tab-${activePhase.n}`}
            tabIndex={0}
            className="card-surface mt-8 bg-paper p-6"
          >
            <div ref={panelInnerRef}>
              <PhaseDetailContent phase={activePhase} simStage={simStage} />
            </div>
          </div>
        </div>

        {/* D) MOBILE / TABLET VERTICAL ACCORDION (< 1100px) */}
        <div className="mt-8 min-[1100px]:hidden">
          <div className="relative pl-5">
            <span aria-hidden="true" className="absolute top-6 bottom-6 left-2 w-px bg-line" />

            <div className="space-y-3">
              {phases.map((phase, idx) => {
                const isOpen = mobileOpenPhase === phase.n
                const accordionPanelId = `${baseTabId}-mobile-panel-${phase.n}`
                const gate = gates[idx] // gate after this phase (if idx < 4)
                const gateOpen = gate ? simStage >= gate.from : false

                return (
                  <div key={phase.id}>
                    <div
                      className={`card-surface relative bg-paper ${
                        phase.n === 1 || simStage >= phase.n - 1 ? 'border-ink' : 'border-line'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={accordionPanelId}
                        onClick={() =>
                          setMobileOpenPhase((prev) => (prev === phase.n ? null : phase.n))
                        }
                        className="flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left"
                      >
                        <span className="min-w-0 flex-1 block">
                          <span className="flex flex-wrap items-center gap-2">
                            <PhaseGlyph id={phase.id} />
                            <span className="mono-label text-[0.6875rem] text-ink/75">
                              Phase {phase.n}
                            </span>
                            <StatusBadge status={phase.status} />
                          </span>

                          <span className="mt-2 block text-lg font-semibold tracking-tight text-ink">
                            <PhaseTitle name={phase.name} accent={phase.accent} />
                          </span>
                          <span className="mt-1 block text-sm leading-snug text-ink/85">
                            {phase.job}
                          </span>
                          <span className="mono-label mt-2 block text-[0.6875rem] text-ink/75">
                            For: {phase.buyer}
                          </span>
                        </span>

                        <span
                          aria-hidden="true"
                          className="mono-label mt-1 shrink-0 rounded-full border border-line px-2 py-0.5 text-[0.6875rem] text-ink"
                        >
                          {isOpen ? '−' : '+'}
                        </span>
                      </button>

                      {isOpen ? (
                        <div id={accordionPanelId} className="border-t border-line p-4">
                          <PhaseDetailContent phase={phase} simStage={simStage} />
                        </div>
                      ) : null}
                    </div>

                    {/* Gate Node on Connecting Vertical Line */}
                    {gate ? (
                      <div className="relative my-2 flex items-center gap-2.5 py-1">
                        <span
                          className={`relative -ml-[1.15rem] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-paper ${
                            gateOpen ? 'border-ink' : 'border-line'
                          }`}
                        >
                          <PadlockGlyph open={gateOpen} />
                        </span>
                        <span className="mono-label text-[0.6875rem] text-ink/75">
                          {gateOpen ? ladderCopy.unlockedSimLabel : ladderCopy.lockedSimLabel}
                        </span>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          <p className="accent-word mt-6 text-center text-lg text-ink/85">
            {ladderCopy.ladderNote}
          </p>
        </div>
      </div>
    </section>
  )
}
