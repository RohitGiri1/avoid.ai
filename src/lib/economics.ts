import { CURVE_SAMPLE_VOLUMES, type EconomicsAssumptions } from '@/data/economics'

export interface CurvePoint {
  volume: number
  gpuCount: number
  apiCostPerFileInr: number
  gpuCostPerFileInr: number
  apiMonthlyCostInr: number
  gpuMonthlyCostInr: number
}

/**
 * Computes API inference cost per file in INR (no intermediate rounding).
 */
export function apiCostPerFileInr(assumptions: EconomicsAssumptions): number {
  const usdCost =
    (assumptions.tokensPerFileIn * assumptions.inputUsdPerMTok +
      assumptions.tokensPerFileOut * assumptions.outputUsdPerMTok) /
    1_000_000
  return usdCost * assumptions.fxInrPerUsd
}

/**
 * Number of L4 GPUs required for a monthly file volume (min 1 when volume > 0).
 */
export function gpuCount(volume: number, capacity: number): number {
  if (volume <= 0) return 0
  const safeCapacity = Math.max(1, capacity)
  return Math.max(1, Math.ceil(volume / safeCapacity))
}

/**
 * Total monthly India-hosted GPU infra cost in INR (compute + fixed extras).
 */
export function gpuMonthlyCostInr(volume: number, assumptions: EconomicsAssumptions): number {
  const count = gpuCount(volume, assumptions.capacityFilesPerGpuPerMonth)
  if (count === 0) return 0
  return count * assumptions.l4UsdPerMonth * assumptions.fxInrPerUsd + assumptions.extrasInrPerMonth
}

/**
 * Amortized India-hosted GPU cost per file in INR.
 */
export function gpuCostPerFileInr(volume: number, assumptions: EconomicsAssumptions): number {
  if (volume <= 0) return 0
  return gpuMonthlyCostInr(volume, assumptions) / volume
}

/**
 * Total monthly revenue in INR.
 */
export function revenueMonthlyInr(
  customers: number,
  filesPerCustomerPerMonth: number,
  pricePerFileInr: number,
): number {
  return (
    Math.max(0, customers) * Math.max(0, filesPerCustomerPerMonth) * Math.max(0, pricePerFileInr)
  )
}

/**
 * Gross margin percentage ((price - cost) / price * 100), unrounded.
 */
export function grossMarginPct(pricePerFileInr: number, costPerFileInr: number): number {
  if (pricePerFileInr <= 0) return 0
  return ((pricePerFileInr - costPerFileInr) / pricePerFileInr) * 100
}

/**
 * Computes unit-cost curves across monthly file volumes for both API and GPU hosting.
 */
export function costCurve(
  volumes: readonly number[],
  assumptions: EconomicsAssumptions,
): CurvePoint[] {
  const apiPerFile = apiCostPerFileInr(assumptions)
  return volumes.map((volume) => {
    const count = gpuCount(volume, assumptions.capacityFilesPerGpuPerMonth)
    const gpuMonthly = gpuMonthlyCostInr(volume, assumptions)
    const gpuPerFile = volume > 0 ? gpuMonthly / volume : 0
    return {
      volume,
      gpuCount: count,
      apiCostPerFileInr: apiPerFile,
      gpuCostPerFileInr: gpuPerFile,
      apiMonthlyCostInr: apiPerFile * volume,
      gpuMonthlyCostInr: gpuMonthly,
    }
  })
}

/**
 * Builds dense volume samples that always include exact capacity step transitions
 * (e.g. capacity and capacity + 1) up to 1,000,000.
 */
export function buildCurveVolumes(capacity: number): number[] {
  const set = new Set<number>(CURVE_SAMPLE_VOLUMES)
  for (let k = 1; k <= 3; k++) {
    const capBoundary = k * capacity
    if (capBoundary >= 1000 && capBoundary <= 1_000_000) {
      set.add(capBoundary)
    }
    if (capBoundary + 1 >= 1000 && capBoundary + 1 <= 1_000_000) {
      set.add(capBoundary + 1)
    }
  }
  return Array.from(set).sort((a, b) => a - b)
}

/**
 * Generates conditional scale reading line under the cost curve chart.
 * Uses the exact comparison wording if API and GPU costs at single-GPU capacity are within 25%.
 */
export function describeScaleCostComparison(assumptions: EconomicsAssumptions): string {
  const apiPerFile = apiCostPerFileInr(assumptions)
  const gpuAtCapacity = gpuCostPerFileInr(assumptions.capacityFilesPerGpuPerMonth, assumptions)
  const ceiling = Math.max(apiPerFile, gpuAtCapacity)
  const relDiff = ceiling > 0 ? Math.abs(apiPerFile - gpuAtCapacity) / ceiling : 0

  if (relDiff <= 0.25) {
    return 'At small volumes the GPU’s fixed cost dominates. At scale the two cost about the same.'
  }
  if (apiPerFile < gpuAtCapacity) {
    return 'At small volumes the GPU’s fixed cost dominates. At scale the API model remains cheaper per file.'
  }
  return 'At small volumes the GPU’s fixed cost dominates. At scale the India-hosted GPU is cheaper per file.'
}

/**
 * Half-away-from-zero decimal rounding normalized against IEEE-754 binary drift,
 * used strictly for display formatting.
 */
export function roundDisplay(value: number, decimals: number): number {
  const factor = 10 ** decimals
  const normalized = Number(Math.abs(value).toFixed(decimals + 6))
  return (Math.sign(value) * Math.round(normalized * factor)) / factor
}

export function formatInrAmount(value: number, decimals = 0): string {
  const safe = roundDisplay(value, decimals)
  const formatted = Math.abs(safe).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return safe < 0 ? `-INR ${formatted}` : `INR ${formatted}`
}

export function formatInrLakhCrore(value: number): string {
  if (value >= 10_000_000) {
    const crores = roundDisplay(value / 10_000_000, 2)
    return `${crores.toFixed(2)} crore`
  }
  if (value >= 100_000) {
    const lakhs = roundDisplay(value / 100_000, 2)
    return `${lakhs.toFixed(2)} lakh`
  }
  return ''
}

export function formatMarginPct(margin: number): string {
  const rounded = roundDisplay(margin, 2)
  return `${rounded.toFixed(2)}%`
}
