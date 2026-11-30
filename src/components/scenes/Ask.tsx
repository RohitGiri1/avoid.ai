import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Counter } from '@/components/ui/Counter'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { Wordmark } from '@/components/ui/Wordmark'
import { askCopy } from '@/data/askCopy'
import { site, type SiteConfig } from '@/data/site'
import type { ValidationStepId } from '@/data/validation'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import {
  allocateInr,
  formatInr,
  getRoundBuysSteps,
  hasAsk,
  shouldShowFounderCommitment,
  shouldShowInstrumentNote,
  shouldShowRunway,
} from '@/lib/ask'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { scrollToElement } from '@/lib/lenis'
import { resolveTeamContacts } from '@/lib/team'

export interface AskProps {
  siteConfig?: SiteConfig
  onSelectValidationStep?: (stepId: ValidationStepId) => void
}

const DONUT_RADIUS = 76
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS
const SEGMENT_FILLS = ['#F2F1EC', '#C8C5BC', '#8E8B82', '#55544E', '#3A3A36'] as const
const SEGMENT_SWATCH_CLASSES = [
  'bg-stage-ink',
  'bg-[#C8C5BC]',
  'bg-[#8E8B82]',
  'bg-[#55544E]',
  'bg-[#3A3A36]',
] as const

function buildDonutGeometry(allocated: ReturnType<typeof allocateInr>, patternPrefix: string) {
  let cumulative = 0
  return allocated.map((item, idx) => {
    const segLength = (item.percent / 100) * DONUT_CIRCUMFERENCE
    const offset = -cumulative
    cumulative += segLength
    return {
      ...item,
      idx,
      segLength,
      offset,
      patternId: `${patternPrefix}-pat-${idx % 4}`,
      strokeColor: SEGMENT_FILLS[idx % SEGMENT_FILLS.length] ?? '#F2F1EC',
    }
  })
}

export function Ask({ siteConfig = site, onSelectValidationStep }: AskProps) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const donutSegRefs = useRef<(SVGCircleElement | null)[]>([])
  const hLineRef = useRef<SVGLineElement | null>(null)
  const vLineRef = useRef<SVGLineElement | null>(null)
  const underwritePulseRefs = useRef<(HTMLSpanElement | null)[]>([])
  const underwriteDotRefs = useRef<(HTMLSpanElement | null)[]>([])
  const avoidedCaptionRefs = useRef<(HTMLSpanElement | null)[]>([])
  const fallbackInputRef = useRef<HTMLInputElement | null>(null)

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const patternPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const tableRegionId = useId()

  const [hasEntered, setHasEntered] = useState(prefersReducedMotion)
  const [activeSegmentIdx, setActiveSegmentIdx] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [showFallbackUrl, setShowFallbackUrl] = useState(false)
  const [fallbackUrl, setFallbackUrl] = useState('')

  const { ask, contact } = siteConfig
  const showAsk = hasAsk(ask)
  const allocated = useMemo(
    () => (showAsk && ask.amountInr ? allocateInr(ask.amountInr, ask.useOfFunds) : []),
    [ask.amountInr, ask.useOfFunds, showAsk],
  )
  const buysSteps = useMemo(() => getRoundBuysSteps(), [])
  const formattedTotal = useMemo(
    () => (showAsk && ask.amountInr ? formatInr(ask.amountInr) : null),
    [ask.amountInr, showAsk],
  )
  const contacts = resolveTeamContacts(contact)

  const donutGeometry = useMemo(
    () => buildDonutGeometry(allocated, patternPrefix),
    [allocated, patternPrefix],
  )

  // Scrubbed background transition + entry animations (line draw + 1x coral pulse settling to ink)
  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return

      const segments = donutSegRefs.current.filter(Boolean) as SVGCircleElement[]
      const pulses = underwritePulseRefs.current.filter(Boolean) as HTMLSpanElement[]
      const dots = underwriteDotRefs.current.filter(Boolean) as HTMLSpanElement[]
      const captions = avoidedCaptionRefs.current.filter(Boolean) as HTMLSpanElement[]
      const trackLines = [hLineRef.current, vLineRef.current].filter(Boolean) as SVGLineElement[]

      if (prefersReducedMotion) {
        gsap.set(section, { backgroundColor: '#0B0D12' })
        setHasEntered(true)
        donutGeometry.forEach((seg, idx) => {
          const el = segments[idx]
          if (el) {
            gsap.set(el, {
              strokeDasharray: `${seg.segLength} ${DONUT_CIRCUMFERENCE}`,
              strokeDashoffset: seg.offset,
            })
          }
        })
        trackLines.forEach((line) => gsap.set(line, { drawSVG: '0% 100%' }))
        gsap.set(dots, { backgroundColor: '#F2F1EC', scale: 1 })
        gsap.set(pulses, { opacity: 0, scale: 1 })
        gsap.set(captions, { opacity: 1, y: 0 })
        return
      }

      const bgTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 95%',
          end: 'top 35%',
          scrub: true,
        },
      })
      bgTl.fromTo(
        section,
        { backgroundColor: '#F7F5F0' },
        { backgroundColor: '#0B0D12', duration: 1, ease: 'none' },
      )

      // Initialize strokes / pulse states cleanly before entry
      donutGeometry.forEach((seg, idx) => {
        const el = segments[idx]
        if (el) {
          gsap.set(el, {
            strokeDasharray: `0 ${DONUT_CIRCUMFERENCE}`,
            strokeDashoffset: seg.offset,
          })
        }
      })
      trackLines.forEach((line) => gsap.set(line, { drawSVG: '0% 0%' }))
      gsap.set(dots, { backgroundColor: '#F2F1EC', scale: 1 })
      gsap.set(pulses, { opacity: 0, scale: 1 })
      gsap.set(captions, { opacity: 0, y: 4 })

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 68%',
        once: true,
        onEnter: () => {
          setHasEntered(true)
          headlineTlRef.current?.play(0)

          donutGeometry.forEach((seg, idx) => {
            const el = segments[idx]
            if (el) {
              gsap.to(el, {
                strokeDasharray: `${seg.segLength} ${DONUT_CIRCUMFERENCE}`,
                duration: 0.75,
                delay: idx * 0.08,
                ease: 'power2.out',
              })
            }
          })

          const closingTl = gsap.timeline()
          trackLines.forEach((line) => {
            closingTl.to(line, { drawSVG: '0% 100%', duration: 0.7, ease: 'power2.out' }, 0)
          })
          // Single coral "red moment" pulse on Underwrite node, then settle to neutral ink (never green)
          closingTl
            .to(dots, { backgroundColor: '#FF4B3A', scale: 1.35, duration: 0.25 }, 0.35)
            .fromTo(
              pulses,
              { opacity: 0.75, scale: 1 },
              { opacity: 0, scale: 2.3, duration: 0.65, ease: 'power2.out' },
              0.35,
            )
            .to(dots, { backgroundColor: '#F2F1EC', scale: 1, duration: 0.35 }, 0.75)
            .to(captions, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.85)
        },
      })

      return () => {
        bgTl.kill()
        entryTrigger.kill()
      }
    },
    {
      scope: sectionRef,
      dependencies: [prefersReducedMotion, showAsk, donutGeometry.length],
      revertOnUpdate: true,
    },
  )

  useEffect(() => {
    if (showFallbackUrl && fallbackInputRef.current) {
      fallbackInputRef.current.focus()
      fallbackInputRef.current.select()
    }
  }, [showFallbackUrl])

  const handleCopyLink = async () => {
    const href = typeof window !== 'undefined' ? window.location.href : ''
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(href)
        setShowFallbackUrl(false)
        setCopyStatus(askCopy.copySuccess)
        return
      }
      throw new Error('Clipboard API unavailable')
    } catch {
      setFallbackUrl(href)
      setShowFallbackUrl(true)
      setCopyStatus(askCopy.copyFallbackLabel)
    }
  }

  const handleLegendKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (donutGeometry.length === 0) return
    let next: number | null = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      next = (idx + 1) % donutGeometry.length
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      next = (idx - 1 + donutGeometry.length) % donutGeometry.length
    }
    if (next !== null) {
      event.preventDefault()
      setActiveSegmentIdx(next)
      const container = event.currentTarget.parentElement
      const btns = container?.querySelectorAll('button')
      ;(btns?.[next] as HTMLButtonElement | undefined)?.focus()
    }
  }

  const handleJumpToLadder = () => {
    const ladder = document.getElementById('ladder')
    if (ladder) {
      scrollToElement(ladder, prefersReducedMotion)
    }
  }

  const activeFundNote =
    activeSegmentIdx !== null ? donutGeometry[activeSegmentIdx]?.note : undefined

  return (
    <section
      ref={sectionRef}
      id="ask"
      data-scene-id="ask"
      aria-labelledby={headingId}
      className={`relative flex min-h-screen w-full flex-col justify-center overflow-x-clip px-5 py-20 text-stage-ink sm:px-8 md:px-12 md:py-24 lg:px-16 ${
        prefersReducedMotion ? 'bg-stage' : 'bg-paper'
      }`}
    >
      <div className="mx-auto w-full max-w-6xl space-y-10">
        <div className="rounded-2xl border border-stage-ink/15 bg-[#0e1118] p-6 sm:p-8 lg:p-10">
          <p className="mono-label text-stage-ink/70">{askCopy.cornerLabel}</p>

          {/* A) Optional ASK & Use of Funds (rendered ONLY when hasAsk === true) */}
          {showAsk && formattedTotal ? (
            <div className="mt-6 space-y-6" data-testid="ask-details-block">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
                {/* Left: Amount, runway, commitment, instrument */}
                <div
                  data-testid="ask-amount-card"
                  className="flex flex-col justify-between rounded-2xl border border-stage-ink/15 bg-[#121620] p-6 lg:col-span-5"
                >
                  <div>
                    <p className="mono-label text-xs text-stage-ink/75">{askCopy.askTitle}</p>
                    <p
                      data-testid="ask-counter-value"
                      className="mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums text-stage-ink sm:text-4xl"
                    >
                      <Counter
                        target={ask.amountInr!}
                        trigger={hasEntered}
                        duration={1.1}
                        format={(val) => formatInr(Math.round(val)).grouped}
                      />
                    </p>
                    {formattedTotal.words ? (
                      <p className="mt-1 font-mono text-sm text-stage-ink/80">
                        {formattedTotal.words}
                      </p>
                    ) : null}
                  </div>

                  {(shouldShowRunway(ask) ||
                    shouldShowFounderCommitment(ask) ||
                    shouldShowInstrumentNote(ask)) && (
                    <dl className="mt-6 space-y-3 border-t border-stage-ink/15 pt-4 text-sm">
                      {shouldShowRunway(ask) ? (
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="mono-label text-[0.6875rem] text-stage-ink/70">
                            {askCopy.runwayLabel}
                          </dt>
                          <dd className="font-mono text-stage-ink" data-testid="ask-runway-value">
                            {ask.runwayMonths} {askCopy.runwayUnit}
                          </dd>
                        </div>
                      ) : null}

                      {shouldShowFounderCommitment(ask) ? (
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="mono-label text-[0.6875rem] text-stage-ink/70">
                            {askCopy.commitmentLabel}
                          </dt>
                          <dd
                            className="font-mono text-stage-ink"
                            data-testid="ask-commitment-value"
                          >
                            {ask.founderCommitment}
                          </dd>
                        </div>
                      ) : null}

                      {shouldShowInstrumentNote(ask) ? (
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="mono-label text-[0.6875rem] text-stage-ink/70">
                            {askCopy.instrumentLabel}
                          </dt>
                          <dd className="text-right text-xs text-stage-ink/85">
                            {ask.instrumentNote}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  )}
                </div>

                {/* Right: Inline SVG Donut + Legend + Accessible Table Toggle */}
                <div
                  data-testid="ask-use-of-funds-card"
                  className="flex flex-col justify-between rounded-2xl border border-stage-ink/15 bg-[#121620] p-6 lg:col-span-7"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="mono-label text-xs text-stage-ink/75">
                      {askCopy.useOfFundsTitle}
                    </p>
                    <button
                      type="button"
                      data-testid="ask-table-toggle"
                      aria-expanded={showTable}
                      aria-controls={tableRegionId}
                      onClick={() => setShowTable((prev) => !prev)}
                      className="mono-label min-h-9 rounded-full border border-stage-ink/25 bg-[#0e1118] px-3 py-1 text-[0.625rem] text-stage-ink hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                    >
                      {showTable ? askCopy.hideTableLabel : askCopy.viewTableLabel}
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[196px_1fr] sm:items-center">
                    {/* Inline monochrome SVG Donut */}
                    <div className="mx-auto w-44 sm:w-48">
                      <svg
                        viewBox="0 0 220 220"
                        aria-hidden="true"
                        data-testid="ask-donut-svg"
                        className="block h-auto w-full"
                      >
                        <defs>
                          <pattern
                            id={`${patternPrefix}-pat-0`}
                            width="6"
                            height="6"
                            patternUnits="userSpaceOnUse"
                          >
                            <rect width="6" height="6" fill={SEGMENT_FILLS[0]} />
                          </pattern>
                          <pattern
                            id={`${patternPrefix}-pat-1`}
                            width="6"
                            height="6"
                            patternUnits="userSpaceOnUse"
                            patternTransform="rotate(45)"
                          >
                            <rect width="6" height="6" fill={SEGMENT_FILLS[1]} />
                            <line
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="6"
                              stroke="#0B0D12"
                              strokeOpacity="0.35"
                              strokeWidth="1.5"
                            />
                          </pattern>
                          <pattern
                            id={`${patternPrefix}-pat-2`}
                            width="6"
                            height="6"
                            patternUnits="userSpaceOnUse"
                          >
                            <rect width="6" height="6" fill={SEGMENT_FILLS[2]} />
                            <circle cx="3" cy="3" r="1" fill="#0B0D12" fillOpacity="0.45" />
                          </pattern>
                          <pattern
                            id={`${patternPrefix}-pat-3`}
                            width="6"
                            height="6"
                            patternUnits="userSpaceOnUse"
                          >
                            <rect width="6" height="6" fill={SEGMENT_FILLS[3]} />
                            <line
                              x1="0"
                              y1="3"
                              x2="6"
                              y2="3"
                              stroke="#F2F1EC"
                              strokeOpacity="0.35"
                              strokeWidth="1.2"
                            />
                          </pattern>
                        </defs>

                        <circle
                          cx="110"
                          cy="110"
                          r={DONUT_RADIUS}
                          fill="none"
                          stroke="rgba(242, 241, 236, 0.1)"
                          strokeWidth="26"
                        />

                        <g transform="rotate(-90 110 110)">
                          {donutGeometry.map((seg, idx) => {
                            const isActive = activeSegmentIdx === idx
                            const dimmed = activeSegmentIdx !== null && activeSegmentIdx !== idx
                            return (
                              <circle
                                key={seg.id}
                                ref={(el) => {
                                  donutSegRefs.current[idx] = el
                                }}
                                cx="110"
                                cy="110"
                                r={DONUT_RADIUS}
                                fill="none"
                                stroke={`url(#${seg.patternId})`}
                                strokeWidth={26}
                                data-testid={`donut-seg-${seg.id}`}
                                data-seg-length={seg.segLength.toFixed(2)}
                                style={{
                                  opacity: dimmed ? 0.38 : 1,
                                  transform: isActive ? 'scale(1.03)' : 'scale(1)',
                                  transformOrigin: '110px 110px',
                                  transition: prefersReducedMotion
                                    ? 'none'
                                    : 'opacity 150ms ease, transform 150ms ease',
                                }}
                              />
                            )
                          })}
                        </g>
                      </svg>
                      <p className="visually-hidden">{askCopy.donutAriaLabel}</p>
                    </div>

                    {/* Interactive legend */}
                    <div className="space-y-2" data-testid="ask-donut-legend">
                      {donutGeometry.map((seg, idx) => {
                        const isSelected = activeSegmentIdx === idx
                        const swatchClass =
                          SEGMENT_SWATCH_CLASSES[idx % SEGMENT_SWATCH_CLASSES.length]
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            data-testid={`ask-legend-btn-${seg.id}`}
                            aria-pressed={isSelected}
                            onClick={() => setActiveSegmentIdx(idx)}
                            onMouseEnter={() => setActiveSegmentIdx(idx)}
                            onMouseLeave={() => setActiveSegmentIdx(null)}
                            onFocus={() => setActiveSegmentIdx(idx)}
                            onBlur={() => setActiveSegmentIdx(null)}
                            onKeyDown={(e) => handleLegendKeyDown(e, idx)}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink ${
                              isSelected
                                ? 'border-stage-ink bg-[#191f2d]'
                                : 'border-stage-ink/15 bg-[#0e1118] hover:border-stage-ink/45'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`inline-block h-3 w-3 shrink-0 rounded-sm border border-stage-ink/40 ${swatchClass}`}
                              />
                              <span className="truncate text-xs font-medium text-stage-ink sm:text-sm">
                                {seg.label}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-xs tabular-nums text-stage-ink/85">
                              {seg.percent}% · {formatInr(seg.amountInr).grouped}
                            </span>
                          </button>
                        )
                      })}

                      {activeFundNote ? (
                        <p
                          data-testid="ask-fund-note"
                          className="rounded-lg border border-stage-ink/15 bg-[#0e1118] px-3 py-2 text-xs text-stage-ink/85"
                        >
                          {activeFundNote}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {showTable ? (
                    <div
                      id={tableRegionId}
                      tabIndex={0}
                      role="region"
                      aria-label={askCopy.tableCaption}
                      data-testid="ask-funds-table-region"
                      className="mt-5 overflow-x-auto rounded-lg border border-stage-ink/15 bg-[#0e1118] p-3 focus-visible:outline-2 focus-visible:outline-stage-ink"
                    >
                      <table className="w-full min-w-[380px] border-collapse text-left font-mono text-xs tabular-nums text-stage-ink">
                        <caption className="pb-2 text-left text-[0.6875rem] text-stage-ink/75">
                          {askCopy.tableCaption}
                        </caption>
                        <thead>
                          <tr className="border-b border-stage-ink/15 text-[0.6875rem] text-stage-ink/75">
                            <th className="py-2 pr-3 font-medium">Allocation</th>
                            <th className="py-2 pr-3 font-medium">Share</th>
                            <th className="py-2 pr-3 font-medium">Amount</th>
                            <th className="py-2 font-medium">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stage-ink/10">
                          {allocated.map((row) => (
                            <tr key={row.id}>
                              <td className="py-2 pr-3">{row.label}</td>
                              <td className="py-2 pr-3">{row.percent}%</td>
                              <td className="py-2 pr-3">{formatInr(row.amountInr).grouped}</td>
                              <td className="py-2 font-sans text-stage-ink/75">
                                {row.note ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* What this round buys (derived from validation.ts + Gate 1->2 ladder link) */}
              <div
                data-testid="ask-buys-card"
                className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="mono-label text-xs text-stage-ink/75">{askCopy.buysTitle}</p>
                  <p className="mono-label text-[0.625rem] text-stage-ink/70">{askCopy.buysNote}</p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {buysSteps.map((step) => (
                    <button
                      key={step.id}
                      type="button"
                      data-testid={`ask-buys-step-${step.id}`}
                      onClick={() => onSelectValidationStep?.(step.id)}
                      className="flex flex-col justify-between rounded-xl border border-stage-ink/15 bg-[#0e1118] p-4 text-left transition-colors hover:border-stage-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                    >
                      <div>
                        <span className="mono-label text-[0.625rem] text-stage-ink/70">
                          0{step.n}
                        </span>
                        <p className="mt-1 text-sm font-semibold text-stage-ink">{step.title}</p>
                      </div>
                      {step.target ? (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs text-stage-ink/85">
                            {step.target.value} {step.target.unit}
                          </span>
                          <span className="mono-label rounded-full border border-stage-ink/30 px-2 py-0.5 text-[0.58rem] text-stage-ink">
                            {askCopy.planBadge}
                          </span>
                        </div>
                      ) : null}
                    </button>
                  ))}
                </div>

                <div className="mt-4 border-t border-stage-ink/15 pt-4">
                  <button
                    type="button"
                    data-testid="ask-gate-ladder-link"
                    onClick={handleJumpToLadder}
                    className="mono-label text-xs text-stage-ink underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                  >
                    {askCopy.buysGateLine}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* B) CLOSING BLOCK (Always rendered) */}
          <div
            data-testid="ask-closing-block"
            className={`${showAsk ? 'mt-12 border-t border-stage-ink/15 pt-10' : 'mt-6'}`}
          >
            {/* Compact journey line without Default node */}
            <p className="visually-hidden">{askCopy.closingJourneySrDescription}</p>

            {/* Desktop horizontal closing journey */}
            <div
              aria-hidden="true"
              className="hidden sm:block"
              data-testid="closing-journey-desktop"
            >
              <div className="relative mx-auto max-w-4xl px-4 py-8">
                <svg viewBox="0 0 800 12" className="h-3 w-full overflow-visible">
                  <line
                    x1="20"
                    y1="6"
                    x2="780"
                    y2="6"
                    stroke="rgba(242, 241, 236, 0.16)"
                    strokeWidth="2"
                  />
                  <line
                    ref={hLineRef}
                    x1="20"
                    y1="6"
                    x2="780"
                    y2="6"
                    stroke="rgba(242, 241, 236, 0.68)"
                    strokeWidth="2"
                  />
                </svg>

                <div className="mt-1 grid grid-cols-5">
                  {askCopy.closingJourneyLabels.map((label, idx) => {
                    const isUnderwrite = label === 'Underwrite'
                    return (
                      <div key={label} className="relative flex flex-col items-center text-center">
                        <div className="relative -top-5 flex h-4 w-4 items-center justify-center">
                          {isUnderwrite ? (
                            <>
                              <span
                                ref={(el) => {
                                  underwritePulseRefs.current[0] = el
                                }}
                                className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-risk"
                              />
                              <span
                                ref={(el) => {
                                  underwriteDotRefs.current[0] = el
                                }}
                                data-testid="closing-underwrite-node"
                                className="inline-block h-3 w-3 rounded-full bg-stage-ink"
                              />
                            </>
                          ) : (
                            <span
                              className={`inline-block h-2.5 w-2.5 rounded-full ${
                                idx === 0 || idx === askCopy.closingJourneyLabels.length - 1
                                  ? 'bg-stage-ink'
                                  : 'bg-stage-ink/70'
                              }`}
                            />
                          )}
                        </div>
                        <span className="mono-label -mt-2 text-[0.6875rem] text-stage-ink/85">
                          {label}
                        </span>
                        {isUnderwrite ? (
                          <span
                            ref={(el) => {
                              avoidedCaptionRefs.current[0] = el
                            }}
                            data-testid="closing-avoided-caption"
                            className="mono-label mt-1 text-[0.625rem] text-stage-ink/75"
                          >
                            {askCopy.avoidedCaption}
                          </span>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Mobile vertical closing journey (< 640px) */}
            <div
              aria-hidden="true"
              className="mb-8 pl-6 sm:hidden"
              data-testid="closing-journey-mobile"
            >
              <div className="relative space-y-4">
                <svg
                  viewBox="0 0 8 220"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute top-2 bottom-2 -left-4 h-[calc(100%-16px)] w-2"
                >
                  <line
                    ref={vLineRef}
                    x1="4"
                    y1="0"
                    x2="4"
                    y2="220"
                    stroke="rgba(242, 241, 236, 0.65)"
                    strokeWidth="2"
                  />
                </svg>
                {askCopy.closingJourneyLabels.map((label) => {
                  const isUnderwrite = label === 'Underwrite'
                  return (
                    <div key={label} className="relative flex items-center gap-3">
                      {isUnderwrite ? (
                        <>
                          <span
                            ref={(el) => {
                              underwritePulseRefs.current[1] = el
                            }}
                            className="pointer-events-none absolute -left-[22px] h-4 w-4 rounded-full border-2 border-risk"
                          />
                          <span
                            ref={(el) => {
                              underwriteDotRefs.current[1] = el
                            }}
                            className="absolute -left-[19px] h-2.5 w-2.5 rounded-full bg-stage-ink"
                          />
                        </>
                      ) : (
                        <span className="absolute -left-[18px] h-2 w-2 rounded-full bg-stage-ink/75" />
                      )}
                      <span className="mono-label text-xs text-stage-ink">{label}</span>
                      {isUnderwrite ? (
                        <span
                          ref={(el) => {
                            avoidedCaptionRefs.current[1] = el
                          }}
                          className="mono-label text-[0.625rem] text-stage-ink/75"
                        >
                          · {askCopy.avoidedCaption}
                        </span>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Wordmark + Closing Headline + Subline + CTAs */}
            <div className="mx-auto max-w-2xl text-center">
              <div className="flex justify-center">
                <Wordmark className="text-3xl text-stage-ink sm:text-4xl" />
              </div>

              <SplitReveal
                as="h2"
                id={headingId}
                trigger={prefersReducedMotion ? 'mount' : 'manual'}
                text={`${askCopy.closingHeadlinePrefix}${askCopy.closingHeadlineAccent}${askCopy.closingHeadlineSuffix}`}
                duration={0.6}
                stagger={0.045}
                onTimeline={(tl) => {
                  headlineTlRef.current = tl
                }}
                className="headline-lg mx-auto mt-5 text-stage-ink"
              >
                {askCopy.closingHeadlinePrefix}
                <span className="font-serif italic text-stage-ink">
                  {askCopy.closingHeadlineAccent}
                </span>
                {askCopy.closingHeadlineSuffix}
              </SplitReveal>

              <p className="mt-3 text-base text-stage-ink/80 sm:text-lg">
                {askCopy.closingSubline}
              </p>

              {/* CTA Row */}
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to="/demo/underwriting"
                  data-testid="ask-cta-demo"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-stage-ink px-6 py-2.5 text-sm font-medium text-stage transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink sm:w-auto"
                >
                  {askCopy.ctaDemo}
                </Link>

                <Link
                  to="/team"
                  data-testid="ask-cta-team"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-stage-ink/35 bg-[#121620] px-6 py-2.5 text-sm font-medium text-stage-ink transition-colors hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink sm:w-auto"
                >
                  {askCopy.ctaTeam}
                </Link>

                {contacts.emailHref ? (
                  <a
                    href={contacts.emailHref}
                    data-testid="ask-cta-talk"
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-stage-ink/35 bg-[#121620] px-6 py-2.5 text-sm font-medium text-stage-ink transition-colors hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink sm:w-auto"
                  >
                    {askCopy.ctaTalk}
                  </a>
                ) : null}

                <button
                  type="button"
                  data-testid="ask-cta-copy"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full border border-stage-ink/35 bg-[#121620] px-6 py-2.5 text-sm font-medium text-stage-ink transition-colors hover:border-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink sm:w-auto"
                >
                  {askCopy.ctaCopy}
                </button>
              </div>

              {showFallbackUrl ? (
                <div className="mt-4" data-testid="ask-copy-fallback">
                  <input
                    ref={fallbackInputRef}
                    type="text"
                    readOnly
                    aria-label={askCopy.copyFallbackLabel}
                    value={fallbackUrl}
                    className="w-full max-w-md rounded-lg border border-stage-ink/30 bg-[#121620] px-3 py-2 font-mono text-xs text-stage-ink focus-visible:outline-2 focus-visible:outline-stage-ink"
                  />
                </div>
              ) : null}

              <p
                role="status"
                aria-live="polite"
                className="mono-label mt-3 min-h-4 text-xs text-stage-ink/80"
              >
                {copyStatus}
              </p>

              <div className="mt-6 space-y-1.5 border-t border-stage-ink/15 pt-6">
                <p className="text-sm text-stage-ink/85">{askCopy.thanksLine}</p>
                <p className="mono-label text-[0.6875rem] text-stage-ink/70">{askCopy.legalLine}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
