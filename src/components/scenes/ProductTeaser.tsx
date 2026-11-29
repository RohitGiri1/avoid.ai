import { useCallback, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { SplitReveal } from '@/components/ui/SplitReveal'
import {
  productTeaserCopy,
  teaserPipelineNodes,
  type TeaserFlagSummary,
  type TeaserPackSnapshot,
} from '@/data/productTeaser'
import rawTeaserSnapshots from '@/data/teaserSnapshot.json'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

const TEASER_PACKS = rawTeaserSnapshots as readonly TeaserPackSnapshot[]

function formatInrCompact(value: number): string {
  return value.toLocaleString('en-IN')
}

function getOutcomeTone(headline: string): {
  badgeClass: string
  dotClass: string
  glyph: string
  toneLabel: string
} {
  if (headline === 'Proceed') {
    return {
      badgeClass: 'border-verified/40 bg-verified/15 text-verified',
      dotClass: 'bg-verified',
      glyph: '✓',
      toneLabel: 'Clean check',
    }
  }
  if (headline === 'Counter-offer' || headline === 'Manual review') {
    return {
      badgeClass: 'border-caution/45 bg-caution/15 text-caution',
      dotClass: 'bg-caution',
      glyph: '!',
      toneLabel: 'Caution',
    }
  }
  return {
    badgeClass: 'border-risk/45 bg-risk/15 text-risk',
    dotClass: 'bg-risk',
    glyph: '×',
    toneLabel: 'Risk flagged',
  }
}

function getSeverityStyle(severity: TeaserFlagSummary['severity']): {
  pillClass: string
  marker: string
  label: string
} {
  if (severity === 'high') {
    return {
      pillClass: 'border-risk/45 bg-risk/15 text-risk',
      marker: '×',
      label: 'HIGH',
    }
  }
  if (severity === 'medium') {
    return {
      pillClass: 'border-caution/45 bg-caution/15 text-caution',
      marker: '!',
      label: 'MED',
    }
  }
  return {
    pillClass: 'border-stage-ink/25 bg-stage-ink/10 text-stage-ink/85',
    marker: '•',
    label: 'LOW',
  }
}

function DocumentStackGraphic({ packTitle }: { packTitle: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-stage-ink/15 bg-[#0e121a] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label rounded border border-stage-ink/20 bg-stage-ink/5 px-2 py-0.5 text-[0.625rem] text-stage-ink/80">
          {productTeaserCopy.stackLabel}
        </span>
        <span className="mono-label text-[0.625rem] text-stage-ink/70">PDF + JSON + CSV</span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <svg
          viewBox="0 0 112 78"
          aria-hidden="true"
          className="h-16 w-24 shrink-0 text-stage-ink"
          fill="none"
        >
          {/* Back sheet */}
          <rect
            x="22"
            y="8"
            width="66"
            height="58"
            rx="5"
            fill="#141925"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          {/* Middle sheet */}
          <rect
            x="16"
            y="12"
            width="66"
            height="58"
            rx="5"
            fill="#181f2e"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.2"
          />
          {/* Front sheet */}
          <path
            d="M10 18a5 5 0 0 1 5-5h47l14 14v39a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5V18z"
            fill="#1e2638"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="1.4"
          />
          {/* Dog-ear fold */}
          <path
            d="M62 13v9a5 5 0 0 0 5 5h9"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          {/* Geometric text rules */}
          <line
            x1="20"
            y1="30"
            x2="52"
            y2="30"
            stroke="currentColor"
            strokeOpacity="0.6"
            strokeWidth="1.8"
          />
          <line
            x1="20"
            y1="39"
            x2="66"
            y2="39"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.6"
          />
          <line
            x1="20"
            y1="47"
            x2="62"
            y2="47"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.6"
          />
          <line
            x1="20"
            y1="55"
            x2="48"
            y2="55"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.6"
          />
          <text
            x="43"
            y="66"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.52"
            fontSize="6.5"
            fontFamily="monospace"
            letterSpacing="1.6"
          >
            {productTeaserCopy.stackWatermark}
          </text>
        </svg>

        <div className="min-w-0">
          <p className="mono-label text-[0.625rem] text-stage-ink/70">Active sample pack</p>
          <p className="mt-1 text-sm font-medium leading-snug text-stage-ink">{packTitle}</p>
        </div>
      </div>
    </div>
  )
}

export function ProductTeaser() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const replayTlRef = useRef<gsap.core.Timeline | null>(null)
  const pipelineLineRef = useRef<HTMLDivElement | null>(null)
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([])
  const outcomeCardRef = useRef<HTMLDivElement | null>(null)
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const hasEnteredViewRef = useRef(false)

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const panelId = useId()

  const defaultIndex = Math.max(
    0,
    TEASER_PACKS.findIndex((p) => p.id === productTeaserCopy.defaultPackId),
  )
  const [activePackId, setActivePackId] = useState<string>(
    TEASER_PACKS[defaultIndex]?.id ?? 'perfect-on-paper',
  )
  const [completedStage, setCompletedStage] = useState<number>(() =>
    prefersReducedMotion ? teaserPipelineNodes.length : 0,
  )
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('')

  const activePack =
    TEASER_PACKS.find((p) => p.id === activePackId) ?? TEASER_PACKS[defaultIndex] ?? TEASER_PACKS[0]

  const buildReplaySequence = useCallback(
    (pack: TeaserPackSnapshot) => {
      replayTlRef.current?.kill()
      replayTlRef.current = null

      if (prefersReducedMotion) {
        setCompletedStage(teaserPipelineNodes.length)
        if (pipelineLineRef.current) {
          gsap.set(pipelineLineRef.current, { scaleX: 1 })
        }
        nodeRefs.current.forEach((node) => {
          if (node) gsap.set(node, { opacity: 1, y: 0 })
        })
        if (outcomeCardRef.current) {
          gsap.set(outcomeCardRef.current, { opacity: 1, y: 0 })
        }
        setLiveAnnouncement(
          `Preview ready for ${pack.title}. Outcome: ${pack.headline}. ${pack.flags.length} flag${pack.flags.length === 1 ? '' : 's'}.`,
        )
        return
      }

      setCompletedStage(0)
      if (pipelineLineRef.current) {
        gsap.set(pipelineLineRef.current, { scaleX: 0, transformOrigin: 'left center' })
      }
      nodeRefs.current.forEach((node) => {
        if (node) gsap.set(node, { opacity: 0.78, y: 4 })
      })
      if (outcomeCardRef.current) {
        gsap.set(outcomeCardRef.current, { opacity: 0, y: 10 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          setLiveAnnouncement(
            `Replay finished for ${pack.title}. Outcome: ${pack.headline}. ${pack.suggestedAction}.`,
          )
        },
      })

      const stepStarts = [0.05, 0.5, 1.0, 1.5, 1.95]
      stepStarts.forEach((atTime, index) => {
        const node = nodeRefs.current[index]
        if (node) {
          tl.to(
            node,
            {
              opacity: 1,
              y: 0,
              duration: 0.34,
              ease: 'power2.out',
              onStart: () => setCompletedStage(index + 1),
            },
            atTime,
          )
        }
      })

      if (pipelineLineRef.current) {
        tl.to(
          pipelineLineRef.current,
          {
            scaleX: 1,
            duration: 2.05,
            ease: 'power1.inOut',
          },
          0.08,
        )
      }

      if (outcomeCardRef.current) {
        tl.to(
          outcomeCardRef.current,
          {
            opacity: 1,
            y: 0,
            duration: 0.42,
            ease: 'power2.out',
          },
          2.08,
        )
      }

      replayTlRef.current = tl
    },
    [prefersReducedMotion],
  )

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return

      if (prefersReducedMotion) {
        gsap.set(section, { backgroundColor: '#0B0D12' })
        if (pipelineLineRef.current) gsap.set(pipelineLineRef.current, { scaleX: 1 })
        nodeRefs.current.forEach((node) => {
          if (node) gsap.set(node, { opacity: 1, y: 0 })
        })
        if (outcomeCardRef.current) gsap.set(outcomeCardRef.current, { opacity: 1, y: 0 })
        hasEnteredViewRef.current = true
        return
      }

      const bgTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 95%',
          end: 'bottom 5%',
          scrub: true,
        },
      })

      bgTimeline
        .fromTo(
          section,
          { backgroundColor: '#F7F5F0' },
          { backgroundColor: '#0B0D12', duration: 0.16, ease: 'none' },
        )
        .to(section, { backgroundColor: '#0B0D12', duration: 0.68, ease: 'none' })
        .to(section, { backgroundColor: '#F7F5F0', duration: 0.16, ease: 'none' })

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          hasEnteredViewRef.current = true
          headlineTlRef.current?.play(0)
          const initialPack =
            TEASER_PACKS.find((p) => p.id === productTeaserCopy.defaultPackId) ?? TEASER_PACKS[0]
          if (initialPack) {
            buildReplaySequence(initialPack)
          }
        },
      })

      return () => {
        replayTlRef.current?.kill()
        bgTimeline.kill()
        entryTrigger.kill()
      }
    },
    {
      scope: sectionRef,
      dependencies: [prefersReducedMotion, buildReplaySequence],
      revertOnUpdate: true,
    },
  )

  const selectPack = (pack: TeaserPackSnapshot, shouldFocusTab = false, focusIndex?: number) => {
    setActivePackId(pack.id)
    if (shouldFocusTab && typeof focusIndex === 'number') {
      tabButtonRefs.current[focusIndex]?.focus()
    }
    if (prefersReducedMotion || hasEnteredViewRef.current) {
      buildReplaySequence(pack)
    } else {
      hasEnteredViewRef.current = true
      buildReplaySequence(pack)
    }
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % TEASER_PACKS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + TEASER_PACKS.length) % TEASER_PACKS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = TEASER_PACKS.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      const targetPack = TEASER_PACKS[nextIndex]
      if (targetPack) {
        selectPack(targetPack, true, nextIndex)
      }
    }
  }

  if (!activePack) return null

  const outcomeTone = getOutcomeTone(activePack.headline)
  const activeTabButtonId = `teaser-tab-${activePack.id}`
  const displayedStage = prefersReducedMotion ? teaserPipelineNodes.length : completedStage

  return (
    <section
      ref={sectionRef}
      id="product"
      data-scene-id="product"
      aria-labelledby={headingId}
      className={`relative flex min-h-screen w-full flex-col justify-center overflow-x-clip px-5 py-20 text-stage-ink sm:px-8 md:px-12 md:py-24 lg:px-16 ${
        prefersReducedMotion ? 'bg-stage' : 'bg-paper'
      }`}
    >
      <div className="mx-auto w-full max-w-6xl">
        {/* Corner label */}
        <p className="mono-label text-stage-ink/70">{productTeaserCopy.cornerLabel}</p>

        {/* Heading + Honesty line inside dark container so contrast stays crisp during edge scrub */}
        <div className="mt-4 rounded-2xl border border-stage-ink/15 bg-[#0e1119] p-6 sm:p-8 lg:p-10">
          <div className="max-w-3xl">
            <SplitReveal
              as="h2"
              id={headingId}
              trigger={prefersReducedMotion ? 'mount' : 'manual'}
              text={`${productTeaserCopy.headlinePrefix} ${productTeaserCopy.headlineAccent}`}
              duration={0.6}
              stagger={0.045}
              onTimeline={(tl) => {
                headlineTlRef.current = tl
              }}
              className="headline-lg text-stage-ink"
            >
              {productTeaserCopy.headlinePrefix}{' '}
              <span className="font-serif italic text-stage-ink">
                {productTeaserCopy.headlineAccent}
              </span>
            </SplitReveal>

            <p className="mt-3 text-sm leading-relaxed text-stage-ink/75 sm:text-base">
              {productTeaserCopy.honestyLine}
            </p>
          </div>

          {/* Interactive 5-pack ARIA tablist */}
          <div className="mt-7">
            <div
              role="tablist"
              aria-label={productTeaserCopy.selectorAriaLabel}
              className="flex gap-2 overflow-x-auto pb-2"
            >
              {TEASER_PACKS.map((pack, index) => {
                const isSelected = pack.id === activePack.id
                const tabTone = getOutcomeTone(pack.headline)
                return (
                  <button
                    key={pack.id}
                    ref={(el) => {
                      tabButtonRefs.current[index] = el
                    }}
                    id={`teaser-tab-${pack.id}`}
                    type="button"
                    role="tab"
                    data-testid={`teaser-tab-${pack.id}`}
                    data-pack-id={pack.id}
                    aria-selected={isSelected}
                    aria-controls={panelId}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => selectPack(pack)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink ${
                      isSelected
                        ? 'border-stage-ink bg-stage-ink text-stage'
                        : 'border-stage-ink/20 bg-[#141925] text-stage-ink/80 hover:border-stage-ink/45 hover:text-stage-ink'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-1.5 w-1.5 rounded-full ${tabTone.dotClass}`}
                    />
                    <span>{pack.title}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Replay stage */}
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={activeTabButtonId}
            className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
          >
            {/* Left column: document stack + 6-row sample ledger */}
            <div className="space-y-4 lg:col-span-5">
              <DocumentStackGraphic packTitle={activePack.title} />

              <div className="rounded-xl border border-stage-ink/15 bg-[#121620] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-stage-ink">{activePack.persona}</p>
                  <span
                    className={`mono-label rounded-full border px-2.5 py-0.5 text-[0.625rem] ${
                      activePack.arithmeticPasses
                        ? 'border-verified/40 bg-verified/15 text-verified'
                        : 'border-risk/45 bg-risk/15 text-risk'
                    }`}
                  >
                    {activePack.arithmeticPasses
                      ? 'Arithmetic ✓'
                      : `Arithmetic × Row ${activePack.failingRow}`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stage-ink/75">
                  {activePack.tests}
                </p>

                <div className="mt-4">
                  <p className="mono-label text-[0.625rem] text-stage-ink/70">
                    {productTeaserCopy.ledgerCaption}
                  </p>
                  <div className="mt-2 overflow-hidden rounded-lg border border-stage-ink/15 bg-[#0b0e15]">
                    <ul className="divide-y divide-stage-ink/10" aria-label="Sample ledger excerpt">
                      {activePack.ledgerExcerpt.map((row) => {
                        const isFailingRow =
                          activePack.failingRow !== null && row.rowNumber === activePack.failingRow
                        return (
                          <li
                            key={`${activePack.id}-row-${row.rowNumber}`}
                            data-failing-row={isFailingRow ? 'true' : undefined}
                            className={`px-3 py-2 text-[0.75rem] leading-snug ${
                              isFailingRow
                                ? 'border-l-2 border-risk bg-risk/15 text-stage-ink'
                                : 'text-stage-ink/85'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-mono text-[0.6875rem] tabular-nums text-stage-ink/70">
                                #{row.rowNumber} · {row.date}
                              </span>
                              <span className="font-mono text-[0.6875rem] font-medium tabular-nums text-stage-ink">
                                Bal ₹{formatInrCompact(row.balance)}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-baseline justify-between gap-2">
                              <span className="truncate text-stage-ink/85">{row.narration}</span>
                              <span
                                className={`shrink-0 font-mono text-[0.6875rem] tabular-nums ${
                                  row.credit > 0 ? 'text-verified' : 'text-stage-ink/75'
                                }`}
                              >
                                {row.credit > 0
                                  ? `+₹${formatInrCompact(row.credit)}`
                                  : `-₹${formatInrCompact(row.debit)}`}
                              </span>
                            </div>
                            {isFailingRow ? (
                              <p className="mono-label mt-1 text-[0.625rem] text-risk">
                                × Running balance break at Row {row.rowNumber}
                              </p>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: 5-node animated pipeline + outcome */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-xl border border-stage-ink/15 bg-[#121620] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="mono-label text-[0.6875rem] text-stage-ink/75">Replayed pipeline</p>
                  <span className="mono-label text-[0.625rem] text-stage-ink/70">
                    Step {displayedStage} / {teaserPipelineNodes.length}
                  </span>
                </div>

                {/* Progress bar (desktop horizontal) */}
                <div className="mt-3 hidden h-0.5 w-full overflow-hidden rounded-full bg-stage-ink/15 min-[900px]:block">
                  <div
                    ref={pipelineLineRef}
                    className="h-full w-full rounded-full bg-stage-ink/70"
                    style={{
                      transform: prefersReducedMotion ? 'scaleX(1)' : 'scaleX(0)',
                      transformOrigin: 'left center',
                    }}
                  />
                </div>

                {/* 5-node sequence: vertical below 900px, 5 columns at >= 900px */}
                <div className="mt-3 grid grid-cols-1 gap-2.5 min-[900px]:grid-cols-5">
                  {teaserPipelineNodes.map((node, idx) => {
                    const reached = displayedStage >= idx + 1
                    const isArithFail =
                      node.id === 'verify-arithmetic' && !activePack.arithmeticPasses
                    const hasCrossCheckFlags =
                      node.id === 'cross-check' && activePack.flags.length > 0
                    const statusGlyph = !reached
                      ? '·'
                      : isArithFail || hasCrossCheckFlags
                        ? '!'
                        : '✓'
                    const statusTone = !reached
                      ? 'border-stage-ink/20 bg-stage-ink/5 text-stage-ink/70'
                      : isArithFail
                        ? 'border-risk/45 bg-risk/15 text-risk'
                        : hasCrossCheckFlags
                          ? 'border-caution/45 bg-caution/15 text-caution'
                          : 'border-verified/45 bg-verified/15 text-verified'

                    return (
                      <div
                        key={node.id}
                        ref={(el) => {
                          nodeRefs.current[idx] = el
                        }}
                        className="flex flex-row items-center justify-between gap-3 rounded-lg border border-stage-ink/15 bg-[#0d1018] p-3 min-[900px]:flex-col min-[900px]:items-start min-[900px]:justify-between"
                      >
                        <div className="min-w-0">
                          <span className="mono-label text-[0.6rem] text-stage-ink/70">
                            0{idx + 1} · {node.tag}
                          </span>
                          <p className="mt-1 text-xs font-medium leading-snug text-stage-ink">
                            {node.label}
                          </p>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`mono-label inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${statusTone}`}
                        >
                          {statusGlyph}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Outcome card */}
              <div
                ref={outcomeCardRef}
                data-testid="teaser-outcome"
                className="rounded-xl border border-stage-ink/15 bg-[#121620] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="mono-label text-[0.6875rem] text-stage-ink/70">
                      Replayed outcome
                    </p>
                    <h3 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-stage-ink">
                      {activePack.headline}
                    </h3>
                  </div>

                  <span
                    className={`mono-label inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.6875rem] ${outcomeTone.badgeClass}`}
                  >
                    <span aria-hidden="true">{outcomeTone.glyph}</span>
                    {outcomeTone.toneLabel}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-stage-ink/85">
                  {activePack.suggestedAction}
                </p>

                <div className="mt-4 space-y-2 border-t border-stage-ink/15 pt-4">
                  <p className="mono-label text-[0.625rem] text-stage-ink/70">
                    Flags raised ({activePack.flags.length})
                  </p>
                  {activePack.flags.length === 0 ? (
                    <p className="text-xs text-verified">
                      ✓ No material underwriting flags raised.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {activePack.flags.map((flag) => {
                        const style = getSeverityStyle(flag.severity)
                        return (
                          <li
                            key={`${activePack.id}-${flag.title}`}
                            className="flex items-start gap-2.5 text-xs leading-snug text-stage-ink/85"
                          >
                            <span
                              className={`mono-label mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[0.6rem] ${style.pillClass}`}
                            >
                              <span aria-hidden="true">{style.marker}</span>
                              {style.label}
                            </span>
                            <span>{flag.title}</span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {/* CTAs */}
                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stage-ink/15 pt-5">
                  <Link
                    to={`/demo/underwriting?pack=${encodeURIComponent(activePack.id)}`}
                    data-testid="teaser-try-cta"
                    className="inline-flex min-h-11 items-center rounded-full bg-stage-ink px-5 py-2.5 text-sm font-medium text-stage transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                  >
                    {productTeaserCopy.primaryCtaLabel}
                  </Link>
                  <Link
                    to="/demo/compliance"
                    data-testid="teaser-compliance-cta"
                    className="inline-flex min-h-11 items-center rounded-full border border-stage-ink/25 bg-[#0e1119] px-5 py-2.5 text-sm font-medium text-stage-ink transition-colors hover:border-stage-ink/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink"
                  >
                    {productTeaserCopy.secondaryCtaLabel}
                  </Link>
                </div>
                <p className="mt-3 text-xs text-stage-ink/70">{productTeaserCopy.belowLine}</p>
              </div>
            </div>
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {liveAnnouncement}
          </p>
        </div>
      </div>
    </section>
  )
}
