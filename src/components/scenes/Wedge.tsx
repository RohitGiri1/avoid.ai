import { useId, useMemo, useRef, useState } from 'react'
import { Counter } from '@/components/ui/Counter'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { getClaim } from '@/data/claims'
import { getStat } from '@/data/stats'
import { WEDGE_GOVT_NOTE_STAT_ID, wedgeLayers, type WedgeLayerId } from '@/data/wedge'
import { wedgeCopy } from '@/data/wedgeCopy'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import {
  buildWedgeReadingLine,
  computeBubbleRadii,
  deriveDominantLayerCaption,
  getLayerShare,
  type WedgeViewMode,
} from '@/lib/wedge'

const BUBBLE_MAX_RADIUS = 68
const BUBBLE_MIN_RADIUS = 10

export function Wedge() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const circleRefs = useRef<Record<WedgeLayerId, SVGCircleElement | null>>({
    base: null,
    middle: null,
    upper: null,
  })
  const viewTabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const detailPanelId = useId()

  const [view, setView] = useState<WedgeViewMode>('entities')
  const [selectedLayerId, setSelectedLayerId] = useState<WedgeLayerId>('middle')
  const [hasEntered, setHasEntered] = useState(prefersReducedMotion)

  const bubbles = useMemo(
    () => computeBubbleRadii(wedgeLayers, view, BUBBLE_MAX_RADIUS, BUBBLE_MIN_RADIUS),
    [view],
  )
  const caption = useMemo(() => deriveDominantLayerCaption(wedgeLayers, view), [view])
  const readingLine = useMemo(() => buildWedgeReadingLine(wedgeLayers), [])

  const anyClamped = bubbles.some((b) => b.clampedToMin)
  const selectedLayer =
    wedgeLayers.find((layer) => layer.id === selectedLayerId) ?? wedgeLayers[1] ?? wedgeLayers[0]
  const govtStat = getStat(WEDGE_GOVT_NOTE_STAT_ID)
  const fraudClaim = selectedLayer?.claimIds[0] ? getClaim(selectedLayer.claimIds[0]) : undefined

  // Trigger headline and counter on entry
  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return

      if (prefersReducedMotion) {
        setHasEntered(true)
        return
      }

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          setHasEntered(true)
          headlineTlRef.current?.play(0)
        },
      })

      return () => {
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  // Transform-only scale morph whenever the active metric view changes
  useGSAP(
    () => {
      for (const bubble of bubbles) {
        const el = circleRefs.current[bubble.id]
        if (!el) continue
        const targetScale = bubble.drawnRadius / BUBBLE_MAX_RADIUS
        if (prefersReducedMotion) {
          gsap.set(el, {
            scale: targetScale,
            svgOrigin: '80 80',
          })
        } else {
          gsap.to(el, {
            scale: targetScale,
            svgOrigin: '80 80',
            duration: 0.45,
            ease: 'power2.out',
            overwrite: 'auto',
          })
        }
      }
    },
    { scope: sectionRef, dependencies: [bubbles, prefersReducedMotion] },
  )

  const handleViewTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const viewOrder: WedgeViewMode[] = ['entities', 'assets']
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % viewOrder.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + viewOrder.length) % viewOrder.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = viewOrder.length - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      const nextView = viewOrder[nextIndex]
      if (nextView) {
        setView(nextView)
        viewTabRefs.current[nextIndex]?.focus()
      }
    }
  }

  if (!selectedLayer) return null

  const entitiesPct = getLayerShare(selectedLayer, 'entities')
  const assetsPct = getLayerShare(selectedLayer, 'assets')

  return (
    <section
      ref={sectionRef}
      id="wedge"
      data-scene-id="wedge"
      aria-labelledby={headingId}
      className="flex min-h-screen w-full flex-col justify-center border-b border-line bg-paper px-5 py-20 text-ink sm:px-8 md:px-12 md:py-24 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="mono-label text-ink/70">{wedgeCopy.cornerLabel}</p>

        <div className="mt-4 max-w-4xl">
          <SplitReveal
            as="h2"
            id={headingId}
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text={`${wedgeCopy.headlinePrefix}${wedgeCopy.headlineAccent}${wedgeCopy.headlineSuffix}`}
            duration={0.6}
            stagger={0.045}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg text-ink"
          >
            {wedgeCopy.headlinePrefix}
            <span className="font-serif italic text-ink">{wedgeCopy.headlineAccent}</span>
            {wedgeCopy.headlineSuffix}
          </SplitReveal>
        </div>

        {/* View segmented control + bubbles card */}
        <div className="mt-10 rounded-2xl border border-line bg-[#f2efe8] p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label={wedgeCopy.viewToggleLabel}
              className="inline-flex rounded-full border border-line bg-paper p-1"
            >
              {(['entities', 'assets'] as const).map((mode, idx) => {
                const selected = view === mode
                return (
                  <button
                    key={mode}
                    ref={(el) => {
                      viewTabRefs.current[idx] = el
                    }}
                    type="button"
                    role="tab"
                    data-testid={`wedge-view-${mode}`}
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setView(mode)}
                    onKeyDown={(e) => handleViewTabKeyDown(e, idx)}
                    className={`min-h-10 rounded-full px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      selected ? 'bg-ink text-paper' : 'text-ink/80 hover:text-ink'
                    }`}
                  >
                    {wedgeCopy.views[mode].label}
                  </button>
                )
              })}
            </div>

            {selectedLayer.id === 'middle' ? (
              <span className="mono-label inline-flex items-center gap-1.5 rounded-full border border-caution bg-caution/15 px-3 py-1 text-[0.6875rem] text-ink">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-caution" />
                {wedgeCopy.hypothesisBadge}
              </span>
            ) : null}
          </div>

          {/* Three layer circles in one row (scales down on mobile without horizontal overflow) */}
          <div
            role="group"
            aria-label={wedgeCopy.chartAriaLabel}
            data-testid="wedge-bubbles"
            className="mt-6 grid grid-cols-3 items-stretch gap-2 sm:gap-6"
          >
            {wedgeLayers.map((layer) => {
              const bubble = bubbles.find((b) => b.id === layer.id)
              if (!bubble) return null
              const isSelected = selectedLayerId === layer.id
              const isMiddle = layer.id === 'middle'

              return (
                <button
                  key={layer.id}
                  type="button"
                  data-testid={`wedge-bubble-${layer.id}`}
                  data-drawn-radius={bubble.drawnRadius.toFixed(2)}
                  data-proportional-radius={bubble.proportionalRadius.toFixed(2)}
                  aria-pressed={isSelected}
                  aria-controls={detailPanelId}
                  aria-label={`${layer.label}: ${bubble.share.toFixed(1)}% (${layer.roleLabel})`}
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`group flex min-w-0 flex-col items-center rounded-2xl border p-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:p-4 ${
                    isSelected
                      ? 'border-ink bg-paper'
                      : 'border-transparent bg-paper/45 hover:border-line hover:bg-paper/75'
                  }`}
                >
                  <div className="relative flex h-24 w-24 items-center justify-center sm:h-36 sm:w-36 md:h-40 md:w-40">
                    <svg viewBox="0 0 160 160" aria-hidden="true" className="h-full w-full">
                      <circle
                        ref={(el) => {
                          circleRefs.current[layer.id] = el
                        }}
                        cx="80"
                        cy="80"
                        r={BUBBLE_MAX_RADIUS}
                        fill={isMiddle ? '#e5dfd2' : '#eae6dc'}
                        stroke="#0e0e10"
                        strokeWidth={isMiddle ? 3 : isSelected ? 2 : 1.25}
                        strokeOpacity={isMiddle ? 1 : isSelected ? 0.85 : 0.45}
                      />
                    </svg>
                  </div>

                  <p className="mt-2 font-mono text-base font-semibold tabular-nums text-ink sm:text-xl">
                    <Counter
                      key={`${view}-${layer.id}`}
                      target={bubble.share}
                      decimals={1}
                      suffix="%"
                      trigger={hasEntered}
                      duration={0.55}
                    />
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-ink sm:text-sm">{layer.label}</p>
                  {isMiddle ? (
                    <span className="mono-label mt-1.5 inline-flex items-center rounded-full border border-caution bg-caution/15 px-2 py-0.5 text-[0.58rem] text-ink">
                      {layer.roleLabel}
                    </span>
                  ) : (
                    <span className="mono-label mt-1.5 text-[0.58rem] text-ink/70">
                      {layer.roleLabel}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink" data-testid="wedge-caption">
                {caption}
              </p>
              {anyClamped ? (
                <p
                  className="mono-label mt-1 text-[0.6875rem] text-ink/75"
                  data-testid="wedge-upper-note"
                >
                  {wedgeCopy.upperScaleNote}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-ink/80">{wedgeCopy.govtNoteText}</span>
              <StatChip label={wedgeCopy.govtChipLabel} stat={govtStat} />
            </div>
          </div>
        </div>

        {/* B) Single controlled detail panel */}
        <div
          id={detailPanelId}
          data-testid="wedge-detail-panel"
          className="mt-6 rounded-2xl border border-line bg-paper p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mono-label text-ink/70">Selected layer</p>
              <h3 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-ink">
                {selectedLayer.label}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="mono-label inline-flex items-center gap-1.5 rounded-full border border-caution bg-caution/15 px-3 py-1 text-[0.6875rem] text-ink">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-caution" />
                {wedgeCopy.hypothesisBadge}
              </span>
              <span
                className={`mono-label rounded-full border px-3 py-1 text-[0.6875rem] ${
                  selectedLayer.role === 'beachhead'
                    ? 'border-ink bg-ink text-paper'
                    : 'border-line bg-[#f2efe8] text-ink'
                }`}
              >
                {selectedLayer.roleLabel}
              </span>
            </div>
          </div>

          {/* Two cited shares */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
              <p className="mono-label text-[0.6875rem] text-ink/70">
                {wedgeCopy.entitiesShareLabel}
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {entitiesPct.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
              <p className="mono-label text-[0.6875rem] text-ink/70">
                {wedgeCopy.assetsShareLabel}
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                {assetsPct.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink">
                <span className="font-medium">{wedgeCopy.fraudDirectionsPrefix}</span>{' '}
                {selectedLayer.fraudDirections.applies}
              </p>
              {fraudClaim ? (
                <StatChip label={wedgeCopy.fraudDirectionsChipLabel} claim={fraudClaim} />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm text-ink">
              <span className="font-medium">{wedgeCopy.ewsLabel}</span>
              <span
                data-testid="wedge-ews-status"
                className="mono-label inline-flex items-center gap-1.5 rounded-full border border-line bg-[#f2efe8] px-3 py-1 text-[0.6875rem] text-ink"
              >
                <span aria-hidden="true">
                  {selectedLayer.fraudDirections.ewsRequired ? '✓' : '–'}
                </span>
                <span>
                  {selectedLayer.fraudDirections.ewsRequired ? wedgeCopy.ewsYes : wedgeCopy.ewsNo}
                </span>
              </span>
            </div>

            <div className="rounded-xl border border-line bg-[#f2efe8] p-4">
              <p className="text-sm leading-relaxed text-ink">{selectedLayer.roleNote}</p>
            </div>
          </div>
        </div>

        {/* C) Generated reading line */}
        <p className="mt-6 text-sm leading-relaxed text-ink/85" data-testid="wedge-reading-line">
          {readingLine}
        </p>
      </div>
    </section>
  )
}
