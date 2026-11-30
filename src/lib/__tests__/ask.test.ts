import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { askCopy } from '@/data/askCopy'
import { site, type AskConfig } from '@/data/site'
import {
  allocateInr,
  formatInr,
  getRoundBuysSteps,
  hasAsk,
  shouldShowFounderCommitment,
  shouldShowInstrumentNote,
  shouldShowRunway,
} from '@/lib/ask'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const SCENES_DIR = path.join(ROOT_DIR, 'src', 'components', 'scenes')

afterEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})

describe('P12 ask helpers, allocation, formatting, and copy hygiene', () => {
  it('validates hasAsk strictly across valid, empty, invalid sums, non-positive, and NaN cases', () => {
    expect(hasAsk(site.ask)).toBe(false)

    const valid: AskConfig = {
      amountInr: 5_000_000,
      useOfFunds: [
        { id: 'a', label: 'Engineering', percent: 40 },
        { id: 'b', label: 'Pilots', percent: 25 },
        { id: 'c', label: 'Compute', percent: 20 },
        { id: 'd', label: 'Buffer', percent: 15 },
      ],
    }
    expect(hasAsk(valid)).toBe(true)

    expect(hasAsk({ ...valid, useOfFunds: [] })).toBe(false)
    expect(
      hasAsk({
        ...valid,
        useOfFunds: [{ id: 'single', label: 'All', percent: 100 }],
      }),
    ).toBe(false)
    expect(
      hasAsk({
        ...valid,
        useOfFunds: [
          { id: 'a', label: 'A', percent: 40 },
          { id: 'b', label: 'B', percent: 40 },
        ],
      }),
    ).toBe(false)
    expect(
      hasAsk({
        ...valid,
        useOfFunds: [
          { id: 'a', label: 'A', percent: 60 },
          { id: 'b', label: 'B', percent: 60 },
        ],
      }),
    ).toBe(false)
    expect(hasAsk({ ...valid, amountInr: 0 })).toBe(false)
    expect(hasAsk({ ...valid, amountInr: -500_000 })).toBe(false)
    expect(hasAsk({ ...valid, amountInr: Number.NaN })).toBe(false)
  })

  it('allocates exact integer rupees via largest remainder with no negatives or drift', () => {
    const clean = allocateInr(5_000_000, [
      { id: 'eng', label: 'Engineering', percent: 40 },
      { id: 'pilots', label: 'Pilots', percent: 25 },
      { id: 'compute', label: 'Compute', percent: 20 },
      { id: 'ops', label: 'Ops', percent: 15 },
    ])
    expect(clean.map((i) => i.amountInr)).toEqual([2_000_000, 1_250_000, 1_000_000, 750_000])
    expect(clean.reduce((a, b) => a + b.amountInr, 0)).toBe(5_000_000)

    const awkward1 = allocateInr(100_000, [
      { id: 'x', label: 'X', percent: 33 },
      { id: 'y', label: 'Y', percent: 33 },
      { id: 'z', label: 'Z', percent: 34 },
    ])
    expect(awkward1.reduce((a, b) => a + b.amountInr, 0)).toBe(100_000)
    expect(awkward1.every((i) => i.amountInr >= 0)).toBe(true)

    const awkward2 = allocateInr(1_000_001, [
      { id: 'p', label: 'P', percent: 1 },
      { id: 'q', label: 'Q', percent: 1 },
      { id: 'r', label: 'R', percent: 98 },
    ])
    expect(awkward2.map((i) => i.amountInr)).toEqual([10_000, 10_000, 980_001])
    expect(awkward2.reduce((a, b) => a + b.amountInr, 0)).toBe(1_000_001)
    expect(awkward2.every((i) => i.amountInr >= 0)).toBe(true)
  })

  it('formats INR grouping and lakh/crore boundaries consistently', () => {
    expect(formatInr(99_999)).toEqual({ grouped: 'INR 99,999', words: '' })
    expect(formatInr(100_000)).toEqual({ grouped: 'INR 1,00,000', words: '1.00 lakh' })
    expect(formatInr(5_000_000)).toEqual({ grouped: 'INR 50,00,000', words: '50.00 lakh' })
    expect(formatInr(10_000_000)).toEqual({ grouped: 'INR 1,00,00,000', words: '1.00 crore' })
    expect(formatInr(25_500_000)).toEqual({ grouped: 'INR 2,55,00,000', words: '2.55 crore' })
  })

  it('enforces optional field visibility and clean TODO-free copy', () => {
    expect(shouldShowRunway({ useOfFunds: [] })).toBe(false)
    expect(shouldShowRunway({ useOfFunds: [], runwayMonths: 0 })).toBe(false)
    expect(shouldShowRunway({ useOfFunds: [], runwayMonths: 18 })).toBe(true)

    expect(shouldShowFounderCommitment({ useOfFunds: [] })).toBe(false)
    expect(shouldShowFounderCommitment({ useOfFunds: [], founderCommitment: 'TODO' })).toBe(false)
    expect(shouldShowFounderCommitment({ useOfFunds: [], founderCommitment: 'Full-time' })).toBe(
      true,
    )

    expect(shouldShowInstrumentNote({ useOfFunds: [] })).toBe(false)
    expect(shouldShowInstrumentNote({ useOfFunds: [], instrumentNote: 'SAFE' })).toBe(true)

    for (const val of Object.values(askCopy)) {
      const text = typeof val === 'string' ? val : (val as readonly string[]).join(' ')
      expect(/\bTODO\b/i.test(text), `Found TODO in askCopy: ${text}`).toBe(false)
    }
  })

  it('derives the round buys list directly from validation.ts', async () => {
    const steps = getRoundBuysSteps()
    expect(steps.map((s) => s.id)).toEqual(['discovery', 'benchmark', 'shadow', 'security'])

    const SentinelTitle = 'SENTINEL_VALIDATION_TITLE'
    vi.doMock('@/data/validation', async (importOriginal) => {
      const actual = (await importOriginal()) as typeof import('@/data/validation')
      return {
        ...actual,
        validationSteps: actual.validationSteps.map((s) =>
          s.id === 'benchmark' ? { ...s, title: SentinelTitle } : s,
        ),
      }
    })

    const { getRoundBuysSteps: getMockedBuys } = await import('@/lib/ask')
    const mockedSteps = getMockedBuys()
    expect(mockedSteps.find((s) => s.id === 'benchmark')?.title).toBe(SentinelTitle)
  })

  it('contains zero hard-coded currency figures inside Ask*.tsx', async () => {
    const entries = await fs.readdir(SCENES_DIR)
    const askFiles = entries.filter((name) => /^Ask.*\.tsx$/.test(name))
    expect(askFiles.length).toBeGreaterThanOrEqual(1)

    const hardcodedCurrencyRe = /(?:₹\s*\d|\bINR\s*\d)/i
    for (const fileName of askFiles) {
      const content = await fs.readFile(path.join(SCENES_DIR, fileName), 'utf8')
      expect(hardcodedCurrencyRe.test(content), `Found hard-coded currency in ${fileName}`).toBe(
        false,
      )
    }
  })
})
