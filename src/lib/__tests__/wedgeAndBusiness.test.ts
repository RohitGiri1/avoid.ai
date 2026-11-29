import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { claimsById } from '@/data/claims'
import { defaultAssumptions, illustrativeConfig } from '@/data/economics'
import { statsById } from '@/data/stats'
import { WEDGE_GOVT_NOTE_STAT_ID, wedgeLayers } from '@/data/wedge'
import {
  apiCostPerFileInr,
  costCurve,
  describeScaleCostComparison,
  formatInrAmount,
  formatMarginPct,
  gpuCostPerFileInr,
  gpuCount,
  gpuMonthlyCostInr,
  grossMarginPct,
  revenueMonthlyInr,
  roundDisplay,
} from '@/lib/economics'
import { buildWedgeReadingLine, computeBubbleRadii, deriveDominantLayerCaption } from '@/lib/wedge'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const SCENES_DIR = path.join(ROOT_DIR, 'src', 'components', 'scenes')

describe('P9 economics pure computations', () => {
  it('verifies every golden economics figure at defaults without intermediate rounding', () => {
    const api = apiCostPerFileInr(defaultAssumptions)
    expect(api).toBeCloseTo(0.0945, 6)
    expect(roundDisplay(api, 4)).toBe(0.0945)

    const gpuMonthly30k = gpuMonthlyCostInr(30_000, defaultAssumptions)
    expect(gpuMonthly30k).toBe(36_193)

    expect(roundDisplay(gpuCostPerFileInr(30_000, defaultAssumptions), 4)).toBe(1.2064)
    expect(roundDisplay(gpuCostPerFileInr(1_000, defaultAssumptions), 4)).toBe(36.193)
    expect(roundDisplay(gpuCostPerFileInr(350_000, defaultAssumptions), 4)).toBe(0.1034)
    expect(roundDisplay(gpuCostPerFileInr(350_001, defaultAssumptions), 4)).toBe(0.1954)
    expect(roundDisplay(gpuCostPerFileInr(700_000, defaultAssumptions), 4)).toBe(0.0977)

    const { customers, filesPerCustomerPerMonth, pricePerFileInr } = illustrativeConfig.defaults
    const monthlyRev = revenueMonthlyInr(customers, filesPerCustomerPerMonth, pricePerFileInr)
    expect(monthlyRev).toBe(600_000)
    expect(monthlyRev * 12).toBe(7_200_000)
    expect(formatInrAmount(monthlyRev, 0)).toBe('INR 6,00,000')
    expect(formatInrAmount(monthlyRev * 12, 0)).toBe('INR 72,00,000')

    const apiMargin30k = grossMarginPct(pricePerFileInr, api)
    const gpuMargin30k = grossMarginPct(
      pricePerFileInr,
      gpuCostPerFileInr(30_000, defaultAssumptions),
    )
    expect(formatMarginPct(apiMargin30k)).toBe('99.53%')
    expect(formatMarginPct(gpuMargin30k)).toBe('93.97%')
    expect(gpuMargin30k).toBeGreaterThan(0)

    const gpuMargin1k = grossMarginPct(
      pricePerFileInr,
      gpuCostPerFileInr(1_000, defaultAssumptions),
    )
    expect(formatMarginPct(gpuMargin1k)).toBe('-80.97%')
    expect(gpuMargin1k).toBeLessThan(0)
  })

  it('handles capacity boundaries, gpuCount steps, and both costCurve series', () => {
    expect(gpuCount(0, 350_000)).toBe(0)
    expect(gpuCount(1_000, 350_000)).toBe(1)
    expect(gpuCount(350_000, 350_000)).toBe(1)
    expect(gpuCount(350_001, 350_000)).toBe(2)
    expect(gpuCount(700_000, 350_000)).toBe(2)
    expect(gpuCount(700_001, 350_000)).toBe(3)

    const curve = costCurve([350_000, 350_001], defaultAssumptions)
    expect(curve).toHaveLength(2)
    expect(curve[0]?.gpuCount).toBe(1)
    expect(curve[1]?.gpuCount).toBe(2)
    expect(curve[1]?.gpuCostPerFileInr).toBeGreaterThan(curve[0]?.gpuCostPerFileInr ?? 0)
    expect(curve[0]?.apiCostPerFileInr).toBeCloseTo(0.0945, 6)
    expect(curve[1]?.apiCostPerFileInr).toBeCloseTo(0.0945, 6)
  })

  it('produces conditional reading lines across similar and divergent scale cost branches', () => {
    expect(describeScaleCostComparison(defaultAssumptions)).toBe(
      'At small volumes the GPU’s fixed cost dominates. At scale the two cost about the same.',
    )

    const apiCheaperAssumptions = {
      ...defaultAssumptions,
      l4UsdPerMonth: 900,
    }
    const apiCheaperLine = describeScaleCostComparison(apiCheaperAssumptions)
    expect(apiCheaperLine).not.toBe(
      'At small volumes the GPU’s fixed cost dominates. At scale the two cost about the same.',
    )
    expect(apiCheaperLine).toMatch(/API model remains cheaper/i)

    const gpuCheaperAssumptions = {
      ...defaultAssumptions,
      tokensPerFileIn: 45_000,
    }
    const gpuCheaperLine = describeScaleCostComparison(gpuCheaperAssumptions)
    expect(gpuCheaperLine).toMatch(/India-hosted GPU is cheaper/i)
  })
})

describe('P9 wedge geometry, citations, and component hygiene', () => {
  it('scales bubble areas proportionally to share and enforces minimum visible radius', () => {
    const entityBubbles = computeBubbleRadii(wedgeLayers, 'entities', 68, 10)
    const baseE = entityBubbles.find((b) => b.id === 'base')!
    const middleE = entityBubbles.find((b) => b.id === 'middle')!
    const upperE = entityBubbles.find((b) => b.id === 'upper')!

    expect(baseE.drawnRadius).toBeCloseTo(68, 5)
    expect(baseE.clampedToMin).toBe(false)
    expect(middleE.clampedToMin).toBe(false)
    // Proportional area check: (rMiddle / rBase)^2 === 7.0 / 92.8
    expect((middleE.proportionalRadius / baseE.proportionalRadius) ** 2).toBeCloseTo(
      middleE.share / baseE.share,
      6,
    )
    expect(upperE.proportionalRadius).toBeLessThan(10)
    expect(upperE.drawnRadius).toBe(10)
    expect(upperE.clampedToMin).toBe(true)

    const assetBubbles = computeBubbleRadii(wedgeLayers, 'assets', 68, 10)
    const middleA = assetBubbles.find((b) => b.id === 'middle')!
    const upperA = assetBubbles.find((b) => b.id === 'upper')!
    const baseA = assetBubbles.find((b) => b.id === 'base')!
    expect(middleA.drawnRadius).toBeCloseTo(68, 5)
    expect(upperA.clampedToMin).toBe(false)
    expect(baseA.clampedToMin).toBe(false)
    expect((upperA.proportionalRadius / middleA.proportionalRadius) ** 2).toBeCloseTo(
      upperA.share / middleA.share,
      6,
    )
  })

  it('derives argmax captions and reading lines directly from stats and wedge data', () => {
    expect(deriveDominantLayerCaption(wedgeLayers, 'entities')).toBe('Most NBFCs are Base Layer.')
    expect(deriveDominantLayerCaption(wedgeLayers, 'assets')).toBe(
      'Most assets sit in the Middle Layer.',
    )

    // Reordering input layers does not alter argmax result
    const reversed = [...wedgeLayers].reverse()
    expect(deriveDominantLayerCaption(reversed, 'entities')).toBe('Most NBFCs are Base Layer.')
    expect(deriveDominantLayerCaption(reversed, 'assets')).toBe(
      'Most assets sit in the Middle Layer.',
    )

    expect(buildWedgeReadingLine(wedgeLayers)).toBe(
      'Fraud directions apply to Middle and Upper Layer NBFCs and to larger Base Layer NBFCs.',
    )
  })

  it('verifies every statId and claimId referenced by wedge.ts exists in stats.ts and claims.ts', () => {
    expect(statsById[WEDGE_GOVT_NOTE_STAT_ID]).toBeDefined()
    for (const layer of wedgeLayers) {
      expect(statsById[layer.entitiesStatId]).toBeDefined()
      expect(statsById[layer.assetsStatId]).toBeDefined()
      for (const claimId of layer.claimIds) {
        expect(claimsById[claimId]).toBeDefined()
      }
    }
  })

  it('contains zero hard-coded currency figures inside Wedge* or Business* components', async () => {
    const entries = await fs.readdir(SCENES_DIR)
    const targetFiles = entries.filter((name) => /^(Wedge|Business).*\.tsx$/.test(name))
    expect(targetFiles.length).toBeGreaterThanOrEqual(2)

    const hardcodedCurrencyRe = /(?:₹\s*\d|\bINR\s*\d)/i
    for (const fileName of targetFiles) {
      const content = await fs.readFile(path.join(SCENES_DIR, fileName), 'utf8')
      expect(hardcodedCurrencyRe.test(content), `Found hard-coded currency in ${fileName}`).toBe(
        false,
      )
    }
  })
})
