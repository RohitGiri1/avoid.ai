import type { AskConfig, UseOfFundsItem } from '@/data/site'
import { validationSteps, type ValidationStep, type ValidationStepId } from '@/data/validation'
import { formatInrAmount, formatInrLakhCrore } from '@/lib/economics'
import { isTodo } from '@/lib/team'

export interface AllocatedFundItem {
  id: string
  label: string
  percent: number
  amountInr: number
  note?: string
}

const ROUND_BUYS_ORDER: readonly ValidationStepId[] = [
  'discovery',
  'benchmark',
  'shadow',
  'security',
]

/**
 * Returns true only when ask specifies a positive finite INR amount and at least two
 * positive use-of-funds buckets summing to 100%.
 */
export function hasAsk(ask: AskConfig): boolean {
  if (typeof ask.amountInr !== 'number' || !Number.isFinite(ask.amountInr) || ask.amountInr <= 0) {
    return false
  }
  if (!Array.isArray(ask.useOfFunds) || ask.useOfFunds.length < 2) {
    return false
  }

  let totalPercent = 0
  for (const item of ask.useOfFunds) {
    if (isTodo(item.label)) return false
    if (typeof item.percent !== 'number' || !Number.isFinite(item.percent) || item.percent <= 0) {
      return false
    }
    totalPercent += item.percent
  }

  return Math.abs(totalPercent - 100) < 1e-6
}

/**
 * Allocates integer rupee amounts across useOfFunds using the largest-remainder method
 * so allocations are non-negative and sum strictly to total.
 */
export function allocateInr(
  totalInr: number,
  items: readonly UseOfFundsItem[],
): AllocatedFundItem[] {
  if (!Number.isFinite(totalInr) || totalInr <= 0 || items.length === 0) {
    return []
  }

  const roundedTotal = Math.round(totalInr)
  const percentSum = items.reduce((acc, item) => acc + Math.max(0, item.percent), 0)
  if (percentSum <= 0) return []

  const interim = items.map((item, idx) => {
    const share = Math.max(0, item.percent) / percentSum
    const exact = roundedTotal * share
    const floored = Math.floor(exact)
    const remainder = exact - floored
    return {
      idx,
      item,
      floored,
      remainder,
    }
  })

  const allocatedSum = interim.reduce((acc, entry) => acc + entry.floored, 0)
  let remaining = roundedTotal - allocatedSum

  const sortedByRemainder = [...interim].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-12) {
      return b.remainder - a.remainder
    }
    return a.idx - b.idx
  })

  const extra = new Map<number, number>()
  let cursor = 0
  while (remaining > 0 && sortedByRemainder.length > 0) {
    const target = sortedByRemainder[cursor % sortedByRemainder.length]!
    extra.set(target.idx, (extra.get(target.idx) ?? 0) + 1)
    remaining--
    cursor++
  }

  return interim.map(({ idx, item, floored }) => ({
    id: item.id,
    label: item.label,
    percent: item.percent,
    amountInr: Math.max(0, floored + (extra.get(idx) ?? 0)),
    note: item.note && !isTodo(item.note) ? item.note : undefined,
  }))
}

/**
 * Reuses the shared INR number and lakh/crore word formatters cleanly.
 */
export function formatInr(amountInr: number): { grouped: string; words: string } {
  return {
    grouped: formatInrAmount(amountInr, 0),
    words: formatInrLakhCrore(amountInr),
  }
}

export function shouldShowRunway(ask: AskConfig): boolean {
  return (
    typeof ask.runwayMonths === 'number' &&
    Number.isFinite(ask.runwayMonths) &&
    ask.runwayMonths > 0
  )
}

export function shouldShowFounderCommitment(ask: AskConfig): boolean {
  return !isTodo(ask.founderCommitment)
}

export function shouldShowInstrumentNote(ask: AskConfig): boolean {
  return !isTodo(ask.instrumentNote)
}

/**
 * Derives the 4 validation milestones funded by the round directly from validation.ts.
 */
export function getRoundBuysSteps(): ValidationStep[] {
  const byId = new Map(validationSteps.map((s) => [s.id, s]))
  return ROUND_BUYS_ORDER.map((id) => byId.get(id)).filter((s): s is ValidationStep => Boolean(s))
}
