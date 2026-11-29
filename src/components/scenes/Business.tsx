import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { SplitReveal } from '@/components/ui/SplitReveal'
import { StatChip } from '@/components/ui/StatChip'
import { businessCopy } from '@/data/businessCopy'
import { getClaim } from '@/data/claims'
import {
  apiPricing,
  assumptionFields,
  defaultAssumptions,
  gpuPricing,
  illustrativeConfig,
  localisationClaimId,
  TABLE_SAMPLE_VOLUMES,
  type EconomicsAssumptions,
  type IllustrativeScenario,
} from '@/data/economics'
import type { StatEntry } from '@/data/stats'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import {
  apiCostPerFileInr,
  buildCurveVolumes,
  costCurve,
  describeScaleCostComparison,
  formatInrAmount,
  formatInrLakhCrore,
  formatMarginPct,
  gpuCostPerFileInr,
  gpuCount,
  gpuMonthlyCostInr,
  grossMarginPct,
  revenueMonthlyInr,
} from '@/lib/economics'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'

const CHART_WIDTH = 640
const CHART_HEIGHT = 270
const PAD_LEFT = 54
const PAD_RIGHT = 18
const PAD_TOP = 18
const PAD_BOTTOM = 44
const PLOT_W = CHART_WIDTH - PAD_LEFT - PAD_RIGHT
const PLOT_H = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM
const MIN_VOL = 1000
const MAX_VOL = 1_000_000

const API_SOURCE_STAT: StatEntry = {
  id: 'api-model-pricing',
  value: `$${apiPricing.inputUsdPerMTok.toFixed(2)} / $${apiPricing.outputUsdPerMTok.toFixed(2)}`,
  unit: 'USD per MTok (in / out)',
  label: `${apiPricing.label}. ${apiPricing.note}`,
  kind: apiPricing.kind,
  sourceType: apiPricing.sourceType,
  source: apiPricing.label,
  url: apiPricing.url,
  asOf: apiPricing.asOf,
}

const GPU_SOURCE_STAT: StatEntry = {
  id: 'india-gpu-pricing',
  value: `$${gpuPricing.l4UsdPerMonth.toFixed(2)}`,
  unit: 'USD per month (L4)',
  label: `${gpuPricing.label}. ${gpuPricing.note}`,
  kind: gpuPricing.kind,
  sourceType: gpuPricing.sourceType,
  source: gpuPricing.label,
  url: gpuPricing.url,
}

function logX(volume: number): number {
  const clamped = Math.min(MAX_VOL, Math.max(MIN_VOL, volume))
  const t =
    (Math.log10(clamped) - Math.log10(MIN_VOL)) / (Math.log10(MAX_VOL) - Math.log10(MIN_VOL))
  return PAD_LEFT + t * PLOT_W
}

function sqrtY(value: number, yMax: number): number {
  const clamped = Math.min(yMax, Math.max(0, value))
  const norm = yMax > 0 ? Math.sqrt(clamped / yMax) : 0
  return PAD_TOP + PLOT_H - norm * PLOT_H
}

function sliderPercent(val: number, min: number, max: number): string {
  if (max <= min) return '0%'
  return `${Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100))}%`
}

function buildAssumptionDrafts(
  src: EconomicsAssumptions,
): Record<keyof EconomicsAssumptions, string> {
  return {
    fxInrPerUsd: String(src.fxInrPerUsd),
    tokensPerFileIn: String(src.tokensPerFileIn),
    tokensPerFileOut: String(src.tokensPerFileOut),
    extrasInrPerMonth: String(src.extrasInrPerMonth),
    capacityFilesPerGpuPerMonth: String(src.capacityFilesPerGpuPerMonth),
    inputUsdPerMTok: String(src.inputUsdPerMTok),
    outputUsdPerMTok: String(src.outputUsdPerMTok),
    l4UsdPerMonth: String(src.l4UsdPerMonth),
  }
}

export function Business() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const headlineTlRef = useRef<gsap.core.Timeline | null>(null)
  const markerGroupRef = useRef<SVGGElement | null>(null)

  const prefersReducedMotion = useReducedMotion()
  const headingId = useId()
  const customersId = useId()
  const filesId = useId()
  const priceId = useId()
  const tableRegionId = useId()
  const assumptionsPanelId = useId()

  const [scenario, setScenario] = useState<IllustrativeScenario>(illustrativeConfig.defaults)
  const [assumptions, setAssumptions] = useState<EconomicsAssumptions>(defaultAssumptions)
  const [draftInputs, setDraftInputs] = useState<Record<keyof EconomicsAssumptions, string>>(() =>
    buildAssumptionDrafts(defaultAssumptions),
  )
  const [showTable, setShowTable] = useState(false)
  const [showAssumptions, setShowAssumptions] = useState(false)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

  const totalVolume = scenario.customers * scenario.filesPerCustomerPerMonth
  const monthlyRevenue = revenueMonthlyInr(
    scenario.customers,
    scenario.filesPerCustomerPerMonth,
    scenario.pricePerFileInr,
  )
  const annualRevenue = monthlyRevenue * 12

  const apiPerFile = apiCostPerFileInr(assumptions)
  const apiMonthly = apiPerFile * totalVolume
  const apiMargin = grossMarginPct(scenario.pricePerFileInr, apiPerFile)

  const activeGpus = gpuCount(totalVolume, assumptions.capacityFilesPerGpuPerMonth)
  const gpuMonthly = gpuMonthlyCostInr(totalVolume, assumptions)
  const gpuPerFile = gpuCostPerFileInr(totalVolume, assumptions)
  const gpuMargin = grossMarginPct(scenario.pricePerFileInr, gpuPerFile)

  const isNegativeGpuMargin = gpuMargin < 0

  const curvePoints = useMemo(() => {
    const vols = buildCurveVolumes(assumptions.capacityFilesPerGpuPerMonth)
    return costCurve(vols, assumptions)
  }, [assumptions])

  const tableRows = useMemo(() => {
    const set = new Set<number>(TABLE_SAMPLE_VOLUMES)
    if (totalVolume >= MIN_VOL && totalVolume <= MAX_VOL) {
      set.add(totalVolume)
    }
    return costCurve(
      Array.from(set).sort((a, b) => a - b),
      assumptions,
    )
  }, [assumptions, totalVolume])

  const scaleReading = useMemo(() => describeScaleCostComparison(assumptions), [assumptions])

  const residencyClaim = getClaim(localisationClaimId)

  // Chart Y-axis scale using square-root mapping so both small per-file steps and pilot crossover show cleanly
  const yMax = useMemo(() => {
    const gpuAtMin = curvePoints[0]?.gpuCostPerFileInr ?? 40
    return Math.max(40, Math.ceil(Math.max(scenario.pricePerFileInr * 1.15, gpuAtMin * 1.08)))
  }, [curvePoints, scenario.pricePerFileInr])

  const apiPath = useMemo(() => {
    return curvePoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${logX(pt.volume).toFixed(1)} ${sqrtY(pt.apiCostPerFileInr, yMax).toFixed(1)}`,
      )
      .join(' ')
  }, [curvePoints, yMax])

  const gpuPath = useMemo(() => {
    return curvePoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${logX(pt.volume).toFixed(1)} ${sqrtY(pt.gpuCostPerFileInr, yMax).toFixed(1)}`,
      )
      .join(' ')
  }, [curvePoints, yMax])

  const currentMarkerX = logX(totalVolume)
  const priceLineY = sqrtY(scenario.pricePerFileInr, yMax)
  const gpuDotY = sqrtY(gpuPerFile, yMax)
  const apiDotY = sqrtY(apiPerFile, yMax)

  // Headline entry trigger
  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section || prefersReducedMotion) return

      const entryTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top 65%',
        once: true,
        onEnter: () => {
          headlineTlRef.current?.play(0)
        },
      })

      return () => {
        entryTrigger.kill()
      }
    },
    { scope: sectionRef, dependencies: [prefersReducedMotion], revertOnUpdate: true },
  )

  // Transform-only volume marker motion along X
  useGSAP(
    () => {
      const marker = markerGroupRef.current
      if (!marker) return
      if (prefersReducedMotion) {
        gsap.set(marker, { x: currentMarkerX })
      } else {
        gsap.to(marker, {
          x: currentMarkerX,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        })
      }
    },
    { scope: sectionRef, dependencies: [currentMarkerX, prefersReducedMotion] },
  )

  // Debounced polite aria-live announcement
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLiveAnnouncement(
        `${totalVolume.toLocaleString('en-IN')} files per month. Monthly revenue ${formatInrAmount(monthlyRevenue, 0)}. API cost ${formatInrAmount(apiPerFile, 4)} per file. GPU cost ${formatInrAmount(gpuPerFile, 4)} per file using ${activeGpus} GPU${activeGpus === 1 ? '' : 's'}.`,
      )
    }, 350)

    return () => {
      window.clearTimeout(timer)
    }
  }, [activeGpus, apiPerFile, gpuPerFile, monthlyRevenue, totalVolume])

  const monthlyWords = formatInrLakhCrore(monthlyRevenue)
  const annualWords = formatInrLakhCrore(annualRevenue)

  const handleAssumptionChange = (
    key: keyof EconomicsAssumptions,
    raw: string,
    min: number,
    max: number,
  ) => {
    setDraftInputs((prev) => ({ ...prev, [key]: raw }))
    const parsed = Number.parseFloat(raw)
    if (!Number.isFinite(parsed)) return
    const clamped = Math.min(max, Math.max(min, parsed))
    setAssumptions((prev) => ({ ...prev, [key]: clamped }))
  }

  const handleAssumptionBlur = (key: keyof EconomicsAssumptions, min: number, max: number) => {
    const raw = draftInputs[key]
    const parsed = Number.parseFloat(raw)
    const finalValue = Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, parsed))
      : defaultAssumptions[key]
    setAssumptions((prev) => ({ ...prev, [key]: finalValue }))
    setDraftInputs((prev) => ({ ...prev, [key]: String(finalValue) }))
  }

  const handleResetAssumptions = () => {
    setAssumptions(defaultAssumptions)
    setDraftInputs(buildAssumptionDrafts(defaultAssumptions))
  }

  return (
    <section
      ref={sectionRef}
      id="business"
      data-scene-id="business"
      aria-labelledby={headingId}
      className="flex min-h-screen w-full flex-col justify-center border-b border-line bg-paper px-5 py-20 text-ink sm:px-8 md:px-12 md:py-24 lg:px-16"
    >
      <div className="mx-auto w-full max-w-6xl">
        <p className="mono-label text-ink/70">{businessCopy.cornerLabel}</p>

        <div className="mt-4 max-w-4xl">
          <SplitReveal
            as="h2"
            id={headingId}
            trigger={prefersReducedMotion ? 'mount' : 'manual'}
            text={`${businessCopy.headlinePrefix}${businessCopy.headlineAccent}${businessCopy.headlineSuffix}`}
            duration={0.6}
            stagger={0.045}
            onTimeline={(tl) => {
              headlineTlRef.current = tl
            }}
            className="headline-lg text-ink"
          >
            {businessCopy.headlinePrefix}
            <span className="font-serif italic text-ink">{businessCopy.headlineAccent}</span>
            {businessCopy.headlineSuffix}
          </SplitReveal>
        </div>

        {/* A) Model cards (3 hypothesis + 1 muted Later) */}
        <div
          className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          data-testid="business-model-cards"
        >
          {businessCopy.modelCards.map((card) => (
            <div
              key={card.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 ${
                card.muted
                  ? 'border-line bg-paper/65 text-ink/70'
                  : 'border-line bg-[#f2efe8] text-ink'
              }`}
            >
              <div>
                <h3 className="font-sans text-lg font-semibold tracking-tight">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed opacity-85">{card.description}</p>
              </div>
              <div className="mt-4 border-t border-line pt-3">
                <span
                  className={`mono-label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.625rem] ${
                    card.muted
                      ? 'border-line bg-paper text-ink/70'
                      : 'border-caution bg-caution/15 text-ink'
                  }`}
                >
                  {!card.muted ? (
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-caution" />
                  ) : null}
                  {card.badge}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* B) Revenue calculator + C) Cost to serve */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* B) Revenue calculator */}
          <div
            className="rounded-2xl border border-line bg-[#f2efe8] p-5 sm:p-7 lg:col-span-5"
            data-testid="business-calculator"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-sans text-xl font-semibold tracking-tight text-ink">
                {businessCopy.calculator.heading}
              </h3>
              <span className="mono-label rounded-full border border-caution bg-caution/15 px-2.5 py-0.5 text-[0.625rem] text-ink">
                {businessCopy.calculator.tag}
              </span>
            </div>

            {/* Presets */}
            <div className="mt-5">
              <p className="mono-label text-[0.6875rem] text-ink/70">
                {businessCopy.calculator.presetsLabel}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {illustrativeConfig.presets.map((preset) => {
                  const isActive =
                    scenario.customers === preset.customers &&
                    scenario.filesPerCustomerPerMonth === preset.filesPerCustomerPerMonth &&
                    (preset.id !== 'early' ||
                      scenario.pricePerFileInr === illustrativeConfig.defaults.pricePerFileInr)
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`preset-${preset.id}`}
                      onClick={() =>
                        setScenario((prev) => ({
                          customers: preset.customers,
                          filesPerCustomerPerMonth: preset.filesPerCustomerPerMonth,
                          pricePerFileInr:
                            'pricePerFileInr' in preset
                              ? preset.pricePerFileInr
                              : prev.pricePerFileInr,
                        }))
                      }
                      className={`min-h-10 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                        isActive
                          ? 'border-ink bg-ink text-paper'
                          : 'border-line bg-paper text-ink hover:border-ink'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Sliders */}
            <div className="mt-6 space-y-5">
              {/* Customers */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={customersId} className="text-sm font-medium text-ink">
                    {businessCopy.calculator.customersLabel}
                  </label>
                  <span
                    className="font-mono text-sm font-semibold tabular-nums text-ink"
                    data-testid="val-customers"
                  >
                    {scenario.customers}
                  </span>
                </div>
                <input
                  id={customersId}
                  data-testid="slider-customers"
                  type="range"
                  min={illustrativeConfig.ranges.customers.min}
                  max={illustrativeConfig.ranges.customers.max}
                  step={illustrativeConfig.ranges.customers.step}
                  value={scenario.customers}
                  aria-valuetext={`${scenario.customers} NBFC customers`}
                  style={
                    {
                      '--slider-progress': sliderPercent(
                        scenario.customers,
                        illustrativeConfig.ranges.customers.min,
                        illustrativeConfig.ranges.customers.max,
                      ),
                    } as React.CSSProperties
                  }
                  onChange={(e) =>
                    setScenario((prev) => ({
                      ...prev,
                      customers: Number(e.target.value),
                    }))
                  }
                  className="avoid-range mt-1"
                />
              </div>

              {/* Files per customer */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={filesId} className="text-sm font-medium text-ink">
                    {businessCopy.calculator.filesLabel}
                  </label>
                  <span
                    className="font-mono text-sm font-semibold tabular-nums text-ink"
                    data-testid="val-files"
                  >
                    {scenario.filesPerCustomerPerMonth.toLocaleString('en-IN')}
                  </span>
                </div>
                <input
                  id={filesId}
                  data-testid="slider-files"
                  type="range"
                  min={illustrativeConfig.ranges.filesPerCustomerPerMonth.min}
                  max={illustrativeConfig.ranges.filesPerCustomerPerMonth.max}
                  step={illustrativeConfig.ranges.filesPerCustomerPerMonth.step}
                  value={scenario.filesPerCustomerPerMonth}
                  aria-valuetext={`${scenario.filesPerCustomerPerMonth.toLocaleString('en-IN')} files per NBFC per month`}
                  style={
                    {
                      '--slider-progress': sliderPercent(
                        scenario.filesPerCustomerPerMonth,
                        illustrativeConfig.ranges.filesPerCustomerPerMonth.min,
                        illustrativeConfig.ranges.filesPerCustomerPerMonth.max,
                      ),
                    } as React.CSSProperties
                  }
                  onChange={(e) =>
                    setScenario((prev) => ({
                      ...prev,
                      filesPerCustomerPerMonth: Number(e.target.value),
                    }))
                  }
                  className="avoid-range mt-1"
                />
              </div>

              {/* Price per file */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={priceId} className="text-sm font-medium text-ink">
                    {businessCopy.calculator.priceLabel}
                  </label>
                  <span
                    className="font-mono text-sm font-semibold tabular-nums text-ink"
                    data-testid="val-price"
                  >
                    {formatInrAmount(scenario.pricePerFileInr, 0)}
                  </span>
                </div>
                <input
                  id={priceId}
                  data-testid="slider-price"
                  type="range"
                  min={illustrativeConfig.ranges.pricePerFileInr.min}
                  max={illustrativeConfig.ranges.pricePerFileInr.max}
                  step={illustrativeConfig.ranges.pricePerFileInr.step}
                  value={scenario.pricePerFileInr}
                  aria-valuetext={`${formatInrAmount(scenario.pricePerFileInr, 0)} per file`}
                  style={
                    {
                      '--slider-progress': sliderPercent(
                        scenario.pricePerFileInr,
                        illustrativeConfig.ranges.pricePerFileInr.min,
                        illustrativeConfig.ranges.pricePerFileInr.max,
                      ),
                    } as React.CSSProperties
                  }
                  onChange={(e) =>
                    setScenario((prev) => ({
                      ...prev,
                      pricePerFileInr: Number(e.target.value),
                    }))
                  }
                  className="avoid-range mt-1"
                />
              </div>
            </div>

            {/* Live calculator outputs */}
            <div className="mt-6 space-y-3 border-t border-line pt-5">
              <div className="rounded-xl border border-line bg-paper p-4">
                <p className="mono-label text-[0.6875rem] text-ink/70">
                  {businessCopy.calculator.monthlyRevenueLabel}
                </p>
                <p
                  className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink"
                  data-testid="out-monthly-revenue"
                >
                  {formatInrAmount(monthlyRevenue, 0)}
                </p>
                {monthlyWords ? (
                  <p className="font-mono text-xs text-ink/75">{monthlyWords}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-paper p-3.5">
                  <p className="mono-label text-[0.625rem] text-ink/70">
                    {businessCopy.calculator.annualRevenueLabel}
                  </p>
                  <p
                    className="mt-1 font-mono text-base font-semibold tabular-nums text-ink"
                    data-testid="out-annual-revenue"
                  >
                    {formatInrAmount(annualRevenue, 0)}
                  </p>
                  {annualWords ? (
                    <p className="font-mono text-[0.6875rem] text-ink/75">{annualWords}</p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-line bg-paper p-3.5">
                  <p className="mono-label text-[0.625rem] text-ink/70">
                    {businessCopy.calculator.totalFilesLabel}
                  </p>
                  <p
                    className="mt-1 font-mono text-base font-semibold tabular-nums text-ink"
                    data-testid="out-total-files"
                  >
                    {totalVolume.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>

            <p role="status" aria-live="polite" className="visually-hidden">
              {liveAnnouncement}
            </p>
          </div>

          {/* C) Cost to serve panel + log SVG curve */}
          <div
            className="rounded-2xl border border-line bg-paper p-5 sm:p-7 lg:col-span-7"
            data-testid="business-cost-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-sans text-xl font-semibold tracking-tight text-ink">
                {businessCopy.costPanel.heading}
              </h3>
              <span className="mono-label rounded-full border border-line bg-[#f2efe8] px-2.5 py-0.5 text-[0.625rem] text-ink">
                {businessCopy.costPanel.tag}
              </span>
            </div>

            {/* Two columns: API vs GPU */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* API column */}
              <div
                className="rounded-xl border border-line bg-[#f2efe8] p-4"
                data-testid="cost-col-api"
              >
                <p className="text-sm font-semibold text-ink">
                  {businessCopy.costPanel.apiColumnTitle}
                </p>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <p className="mono-label text-[0.625rem] text-ink/70">
                      {businessCopy.costPanel.costPerFileLabel}
                    </p>
                    <p
                      className="font-mono text-lg font-semibold tabular-nums text-ink"
                      data-testid="api-cost-per-file"
                    >
                      {formatInrAmount(apiPerFile, 4)}
                    </p>
                  </div>
                  <div>
                    <p className="mono-label text-[0.625rem] text-ink/70">
                      {businessCopy.costPanel.monthlyCostLabel}
                    </p>
                    <p
                      className="font-mono text-sm font-medium tabular-nums text-ink"
                      data-testid="api-monthly-cost"
                    >
                      {formatInrAmount(apiMonthly, 0)}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="mono-label text-[0.625rem] text-ink/70">
                        {businessCopy.costPanel.grossMarginLabel}
                      </span>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          apiMargin < 0 ? 'text-risk' : 'text-ink'
                        }`}
                        data-testid="api-margin"
                      >
                        {apiMargin < 0 ? '× ' : ''}
                        {formatMarginPct(apiMargin)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper">
                      <div
                        className={`h-full rounded-full ${apiMargin < 0 ? 'bg-risk' : 'bg-ink'}`}
                        style={{
                          width: `${Math.min(100, Math.max(4, Math.abs(apiMargin)))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* India-hosted GPU column */}
              <div
                className="rounded-xl border border-line bg-[#f2efe8] p-4"
                data-testid="cost-col-gpu"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">
                    {businessCopy.costPanel.gpuColumnTitle}
                  </p>
                  <span
                    className="mono-label rounded-full border border-line bg-paper px-2 py-0.5 text-[0.6rem] text-ink"
                    data-testid="gpu-count-badge"
                  >
                    {activeGpus} GPU{activeGpus === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <div>
                    <p className="mono-label text-[0.625rem] text-ink/70">
                      {businessCopy.costPanel.costPerFileLabel}
                    </p>
                    <p
                      className="font-mono text-lg font-semibold tabular-nums text-ink"
                      data-testid="gpu-cost-per-file"
                    >
                      {formatInrAmount(gpuPerFile, 4)}
                    </p>
                  </div>
                  <div>
                    <p className="mono-label text-[0.625rem] text-ink/70">
                      {businessCopy.costPanel.monthlyCostLabel}
                    </p>
                    <p
                      className="font-mono text-sm font-medium tabular-nums text-ink"
                      data-testid="gpu-monthly-cost"
                    >
                      {formatInrAmount(gpuMonthly, 0)}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="mono-label text-[0.625rem] text-ink/70">
                        {businessCopy.costPanel.grossMarginLabel}
                      </span>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isNegativeGpuMargin ? 'text-risk' : 'text-ink'
                        }`}
                        data-testid="gpu-margin"
                      >
                        {isNegativeGpuMargin ? '× ' : ''}
                        {formatMarginPct(gpuMargin)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper">
                      <div
                        className={`h-full rounded-full ${
                          isNegativeGpuMargin ? 'bg-risk' : 'bg-ink'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(4, Math.abs(gpuMargin)))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-ink/75">{businessCopy.costPanel.marginFootnote}</p>

            {/* Pilot reality callout when GPU margin is negative */}
            {isNegativeGpuMargin ? (
              <div
                role="note"
                data-testid="pilot-reality-callout"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-risk bg-risk/10 p-3.5 text-ink"
              >
                <span aria-hidden="true" className="font-mono text-sm font-bold text-risk">
                  !
                </span>
                <div className="text-xs leading-relaxed">
                  <p className="mono-label text-[0.6875rem] text-ink">
                    {businessCopy.costPanel.pilotRealityTitle}
                  </p>
                  <p className="mt-0.5 text-ink">{businessCopy.costPanel.pilotRealityBody}</p>
                </div>
              </div>
            ) : null}

            {/* Inline log-x SVG chart (fits 360px with zero horizontal scroll) */}
            <div className="mt-6 rounded-xl border border-line bg-[#f2efe8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="mono-label text-[0.6875rem] text-ink">
                  {businessCopy.costPanel.chartTitle}
                </p>
                <button
                  type="button"
                  data-testid="toggle-cost-table"
                  aria-expanded={showTable}
                  aria-controls={tableRegionId}
                  onClick={() => setShowTable((prev) => !prev)}
                  className="mono-label min-h-9 rounded-full border border-line bg-paper px-3 py-1 text-[0.625rem] text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {showTable
                    ? businessCopy.costPanel.hideTableLabel
                    : businessCopy.costPanel.viewTableLabel}
                </button>
              </div>

              {/* Legend distinguishing line patterns without color */}
              <div
                className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.6875rem] text-ink"
                aria-label="Chart legend"
              >
                <span className="inline-flex items-center gap-2 font-mono">
                  <svg viewBox="0 0 28 8" aria-hidden="true" className="h-2 w-7">
                    <line x1="0" y1="4" x2="28" y2="4" stroke="#0e0e10" strokeWidth="2.2" />
                  </svg>
                  {businessCopy.costPanel.legendApiLabel}
                </span>
                <span className="inline-flex items-center gap-2 font-mono">
                  <svg viewBox="0 0 28 8" aria-hidden="true" className="h-2 w-7">
                    <line
                      x1="0"
                      y1="4"
                      x2="28"
                      y2="4"
                      stroke="#0e0e10"
                      strokeWidth="2.2"
                      strokeDasharray="6 3"
                    />
                  </svg>
                  {businessCopy.costPanel.legendGpuLabel}
                </span>
                <span className="inline-flex items-center gap-2 font-mono">
                  <svg viewBox="0 0 28 8" aria-hidden="true" className="h-2 w-7">
                    <line
                      x1="0"
                      y1="4"
                      x2="28"
                      y2="4"
                      stroke="#6b6a66"
                      strokeWidth="1.8"
                      strokeDasharray="2 3"
                    />
                  </svg>
                  {businessCopy.costPanel.legendPriceLabel}
                </span>
              </div>

              <div className="mt-3 w-full">
                <svg
                  viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                  role="img"
                  aria-label={businessCopy.costPanel.chartAriaLabel}
                  data-testid="cost-curve-svg"
                  className="block h-auto w-full"
                >
                  {/* Y gridlines and tick labels */}
                  {[0, 1, 5, 20, 40]
                    .filter((t) => t <= yMax)
                    .map((tick) => {
                      const y = sqrtY(tick, yMax)
                      return (
                        <g key={`y-${tick}`}>
                          <line
                            x1={PAD_LEFT}
                            y1={y}
                            x2={CHART_WIDTH - PAD_RIGHT}
                            y2={y}
                            stroke="#d8d3c8"
                            strokeWidth="1"
                          />
                          <text
                            x={PAD_LEFT - 8}
                            y={y + 4}
                            textAnchor="end"
                            fill="#0e0e10"
                            fontSize="10.5"
                            fontFamily="monospace"
                          >
                            {tick}
                          </text>
                        </g>
                      )
                    })}

                  {/* X log gridlines and tick labels */}
                  {[
                    { v: 1000, label: '1k' },
                    { v: 10000, label: '10k' },
                    { v: 100000, label: '100k' },
                    { v: 1000000, label: '1M' },
                  ].map((tick) => {
                    const x = logX(tick.v)
                    return (
                      <g key={`x-${tick.v}`}>
                        <line
                          x1={x}
                          y1={PAD_TOP}
                          x2={x}
                          y2={PAD_TOP + PLOT_H}
                          stroke="#e4e0d8"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={PAD_TOP + PLOT_H + 18}
                          textAnchor="middle"
                          fill="#0e0e10"
                          fontSize="10.5"
                          fontFamily="monospace"
                        >
                          {tick.label}
                        </text>
                      </g>
                    )
                  })}

                  {/* Axes */}
                  <line
                    x1={PAD_LEFT}
                    y1={PAD_TOP}
                    x2={PAD_LEFT}
                    y2={PAD_TOP + PLOT_H}
                    stroke="#0e0e10"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={PAD_LEFT}
                    y1={PAD_TOP + PLOT_H}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={PAD_TOP + PLOT_H}
                    stroke="#0e0e10"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />

                  {/* Axis captions */}
                  <text
                    x={PAD_LEFT + PLOT_W / 2}
                    y={CHART_HEIGHT - 6}
                    textAnchor="middle"
                    fill="#0e0e10"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {businessCopy.costPanel.axisXLabel}
                  </text>
                  <text
                    x={14}
                    y={PAD_TOP + PLOT_H / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 14 ${PAD_TOP + PLOT_H / 2})`}
                    fill="#0e0e10"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {businessCopy.costPanel.axisYLabel}
                  </text>

                  {/* Price per file horizontal dotted line */}
                  <line
                    x1={PAD_LEFT}
                    y1={priceLineY}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={priceLineY}
                    stroke="#6b6a66"
                    strokeWidth="1.8"
                    strokeDasharray="2 4"
                  />

                  {/* GPU cost per file dashed sawtooth curve */}
                  <path
                    d={gpuPath}
                    fill="none"
                    stroke="#0e0e10"
                    strokeWidth="2.2"
                    strokeDasharray="7 4"
                    strokeLinejoin="round"
                  />

                  {/* API cost per file flat solid curve */}
                  <path
                    d={apiPath}
                    fill="none"
                    stroke="#0e0e10"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />

                  {/* Current volume vertical marker (animated via transform X) */}
                  <g
                    ref={markerGroupRef}
                    data-testid="business-volume-marker"
                    data-marker-volume={totalVolume}
                  >
                    <line
                      x1={0}
                      y1={PAD_TOP}
                      x2={0}
                      y2={PAD_TOP + PLOT_H}
                      stroke="#0e0e10"
                      strokeWidth="1.4"
                      strokeOpacity="0.65"
                    />
                    <circle
                      cx={0}
                      cy={gpuDotY}
                      r={4.5}
                      fill={isNegativeGpuMargin ? '#ff4b3a' : '#f7f5f0'}
                      stroke="#0e0e10"
                      strokeWidth="2"
                    />
                    <circle
                      cx={0}
                      cy={apiDotY}
                      r={4}
                      fill="#0e0e10"
                      stroke="#f7f5f0"
                      strokeWidth="1.5"
                    />
                  </g>
                </svg>
              </div>

              <p className="mt-3 text-sm text-ink" data-testid="scale-cost-reading">
                {scaleReading}
              </p>

              {/* Accessible scrollable data table toggle */}
              {showTable ? (
                <div
                  id={tableRegionId}
                  tabIndex={0}
                  role="region"
                  aria-label={businessCopy.costPanel.tableCaption}
                  data-testid="cost-data-table-region"
                  className="mt-4 overflow-x-auto rounded-lg border border-line bg-paper p-3 focus-visible:outline-2 focus-visible:outline-ink"
                >
                  <table className="w-full min-w-[440px] border-collapse text-left font-mono text-xs tabular-nums text-ink">
                    <caption className="pb-2 text-left text-[0.6875rem] text-ink/75">
                      {businessCopy.costPanel.tableCaption}
                    </caption>
                    <thead>
                      <tr className="border-b border-line text-[0.6875rem] text-ink/75">
                        <th className="py-2 pr-3 font-medium">Files / mo</th>
                        <th className="py-2 pr-3 font-medium">GPUs</th>
                        <th className="py-2 pr-3 font-medium">API / file</th>
                        <th className="py-2 pr-3 font-medium">GPU / file</th>
                        <th className="py-2 font-medium">GPU / mo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {tableRows.map((row) => {
                        const isCurrent = row.volume === totalVolume
                        return (
                          <tr
                            key={row.volume}
                            className={isCurrent ? 'bg-[#f2efe8] font-semibold' : undefined}
                          >
                            <td className="py-2 pr-3">
                              {row.volume.toLocaleString('en-IN')}
                              {isCurrent ? ' (current)' : ''}
                            </td>
                            <td className="py-2 pr-3">{row.gpuCount}</td>
                            <td className="py-2 pr-3">
                              {formatInrAmount(row.apiCostPerFileInr, 4)}
                            </td>
                            <td className="py-2 pr-3">
                              {formatInrAmount(row.gpuCostPerFileInr, 4)}
                            </td>
                            <td className="py-2">{formatInrAmount(row.gpuMonthlyCostInr, 0)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* D) Assumptions and sources disclosure */}
        <div className="mt-6 rounded-2xl border border-line bg-[#f2efe8] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="assumptions-toggle"
              aria-expanded={showAssumptions}
              aria-controls={assumptionsPanelId}
              onClick={() => setShowAssumptions((prev) => !prev)}
              className="mono-label inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-paper px-4 py-1.5 text-xs text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span>{showAssumptions ? '−' : '+'}</span>
              <span>{businessCopy.assumptionsPanel.summaryLabel}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <StatChip label={apiPricing.label} stat={API_SOURCE_STAT} />
              <StatChip label={gpuPricing.label} stat={GPU_SOURCE_STAT} />
            </div>
          </div>

          {showAssumptions ? (
            <div
              id={assumptionsPanelId}
              data-testid="assumptions-panel"
              className="mt-5 space-y-5 border-t border-line pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="mono-label text-[0.6875rem] text-ink/80">
                  {businessCopy.assumptionsPanel.gstNote}
                </p>
                <button
                  type="button"
                  data-testid="assumptions-reset"
                  onClick={handleResetAssumptions}
                  className="mono-label min-h-9 rounded-full border border-ink bg-ink px-4 py-1 text-[0.6875rem] text-paper hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {businessCopy.assumptionsPanel.resetLabel}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {assumptionFields.map((field) => {
                  const inputId = `assumption-${field.key}`
                  return (
                    <div
                      key={field.key}
                      className="flex flex-col justify-between rounded-xl border border-line bg-paper p-3.5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <label htmlFor={inputId} className="text-xs font-medium text-ink">
                            {field.label}
                          </label>
                          <span className="mono-label shrink-0 rounded-full border border-caution px-2 py-0.5 text-[0.58rem] text-ink">
                            {field.kind === 'estimate'
                              ? businessCopy.assumptionsPanel.estimateBadge
                              : 'cited'}
                          </span>
                        </div>
                        <p className="mt-1 text-[0.6875rem] leading-snug text-ink/75">
                          {field.rationale}
                        </p>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center gap-2">
                          <input
                            id={inputId}
                            data-testid={`input-${field.key}`}
                            type="number"
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            value={draftInputs[field.key]}
                            onChange={(e) =>
                              handleAssumptionChange(
                                field.key,
                                e.target.value,
                                field.min,
                                field.max,
                              )
                            }
                            onBlur={() => handleAssumptionBlur(field.key, field.min, field.max)}
                            className="w-full rounded-lg border border-line bg-[#f7f5f0] px-2.5 py-1.5 font-mono text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink"
                          />
                          <span className="mono-label shrink-0 text-[0.625rem] text-ink/75">
                            {field.unit}
                          </span>
                        </div>
                        <p className="mono-label mt-1.5 text-[0.6rem] text-ink/70">
                          {field.statusNote}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Residency note + claim chip + illustration disclaimer */}
              <div className="flex flex-col gap-3 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs text-ink">
                    {businessCopy.assumptionsPanel.residencyLine}
                  </span>
                  <StatChip
                    label={businessCopy.assumptionsPanel.residencyChipLabel}
                    claim={residencyClaim}
                  />
                </div>
                <p className="text-xs text-ink/75">
                  {businessCopy.assumptionsPanel.disclaimer}{' '}
                  {businessCopy.assumptionsPanel.memoryNote}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
