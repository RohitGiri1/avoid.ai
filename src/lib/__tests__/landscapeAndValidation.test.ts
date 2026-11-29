import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { claims, claimsById } from '@/data/claims'
import { getGateIntoPhase } from '@/data/ladder'
import { existingVendors, landscapeBets, landscapeCopy } from '@/data/landscape'
import { reinventCopy } from '@/data/underwritingFlow'
import {
  getConsentedVoices,
  getValidationGateCriteria,
  validationCopy,
  validationSteps,
  validationUnknowns,
  validationVoices,
} from '@/data/validation'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const SCENES_DIR = path.join(ROOT_DIR, 'src', 'components', 'scenes')

const WHITELISTED_FIRST_PHRASES = ['Listen first.', 'Underwriting first.']
const BANNED_COMPARATIVE_RE = /\b(first|only|better|faster|best|leading)\b/i

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value)
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out)
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStrings(v, out)
  }
  return out
}

function stripWhitelistedFirst(str: string): string {
  let cleaned = str
  for (const phrase of WHITELISTED_FIRST_PHRASES) {
    cleaned = cleaned.split(phrase).join(' ')
  }
  return cleaned
}

afterEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})

describe('P10 claims audit across entire repository', () => {
  it('ensures every cited claim has valid https sources with asOf, no duplicate URLs, and length <= 400 chars', () => {
    expect(claims.length).toBeGreaterThanOrEqual(10)

    for (const claim of claims) {
      expect(claim.text.length, `Claim ${claim.id} exceeds 400 chars`).toBeLessThanOrEqual(400)
      if (claim.kind === 'cited') {
        expect(claim.sources.length, `Claim ${claim.id} has no sources`).toBeGreaterThanOrEqual(1)
        const hasFullSource = claim.sources.some(
          (src) =>
            src.label.trim().length > 0 &&
            /^https:\/\//.test(src.url) &&
            src.type.trim().length > 0 &&
            typeof src.asOf === 'string' &&
            src.asOf.trim().length > 0,
        )
        expect(hasFullSource, `Claim ${claim.id} lacks a source with label/https/type/asOf`).toBe(
          true,
        )

        const seenUrls = new Set<string>()
        for (const src of claim.sources) {
          expect(src.url.startsWith('https://'), `Non-https URL in ${claim.id}: ${src.url}`).toBe(
            true,
          )
          expect(seenUrls.has(src.url), `Duplicate URL in ${claim.id}: ${src.url}`).toBe(false)
          seenUrls.add(src.url)
        }
      }
    }
  })
})

describe('P10 landscape, validation, voices, and copy hygiene', () => {
  it('validates landscape claimIds, summaries <= 140 chars, and bet targets against validation steps', () => {
    const validStepIds = new Set(validationSteps.map((s) => s.id))

    for (const vendor of existingVendors) {
      expect(vendor.summary.length).toBeLessThanOrEqual(140)
      for (const chip of vendor.chips) {
        expect(claimsById[chip.claimId], `Missing claim ${chip.claimId}`).toBeDefined()
      }
    }

    expect(landscapeBets).toHaveLength(5)
    for (const bet of landscapeBets) {
      expect(validStepIds.has(bet.test), `Unknown step target ${bet.test}`).toBe(true)
    }
  })

  it('validates validation step statuses, plan target kinds, unknowns links, and Reinvent evidence note', () => {
    const validStepIds = new Set(validationSteps.map((s) => s.id))

    for (const step of validationSteps) {
      expect(step.status).toBe('planned')
      if (step.target) {
        expect(step.target.kind).toBe('plan')
      }
    }

    for (const item of validationUnknowns) {
      expect(validStepIds.has(item.answeredBy), `Unknown step ${item.answeredBy}`).toBe(true)
    }

    expect(reinventCopy.evidenceNote).toBe(
      'Many lenders already automate parts of this. Our bet is to rebuild the whole step around evidence.',
    )
  })

  it('selects only consented voices and omits block when voices are empty or unconsented', async () => {
    expect(validationVoices).toHaveLength(0)
    expect(getConsentedVoices([])).toHaveLength(0)
    expect(
      getConsentedVoices([
        { quote: 'Private note', role: 'CRO', orgType: 'Middle Layer NBFC', consent: false },
      ]),
    ).toHaveLength(0)

    const consented = getConsentedVoices([
      { quote: 'Do not publish', role: 'CRO', orgType: 'NBFC', consent: false },
      {
        quote: 'Shadow mode highlighted mismatches in minutes.',
        role: 'Credit Head',
        orgType: 'Mid-size NBFC',
        consent: true,
      },
    ])
    expect(consented).toHaveLength(1)
    expect(consented[0]?.quote).toBe('Shadow mode highlighted mismatches in minutes.')

    const validationSrc = await fs.readFile(path.join(SCENES_DIR, 'Validation.tsx'), 'utf8')
    expect(validationSrc).toContain('getConsentedVoices(voices)')
    expect(validationSrc).toContain('consentedVoices.length > 0')
  })

  it('dynamically reads Gate 1 to 2 criteria from ladder.ts without hard-coding them', async () => {
    const realGate = getGateIntoPhase(2)
    expect(realGate?.criteria).toHaveLength(3)
    expect(getValidationGateCriteria()).toEqual(realGate?.criteria)

    const SentinelCriterion = 'SENTINEL_DYNAMIC_CRITERION_FROM_LADDER'
    vi.doMock('@/data/ladder', async (importOriginal) => {
      const actual = (await importOriginal()) as typeof import('@/data/ladder')
      return {
        ...actual,
        getGateIntoPhase: (n: number) =>
          n === 2
            ? {
                from: 1,
                to: 2,
                criteria: [SentinelCriterion, 'Second dynamic check', 'Third dynamic check'],
              }
            : actual.getGateIntoPhase(n as 1 | 2 | 3 | 4 | 5),
      }
    })

    const { getValidationGateCriteria: getMockedCriteria } = await import('@/data/validation')
    expect(getMockedCriteria()).toContain(SentinelCriterion)

    const validationSrc = await fs.readFile(path.join(SCENES_DIR, 'Validation.tsx'), 'utf8')
    expect(validationSrc).toContain('getValidationGateCriteria()')
    for (const c of realGate?.criteria ?? []) {
      expect(validationSrc).not.toContain(c)
    }
  })

  it('contains zero hard-coded numeric+unit strings in Landscape*/Validation* and zero comparative words beyond exact whitelist', async () => {
    const dataCopyStrings = [
      ...collectStrings(
        existingVendors.map((v) => ({ name: v.name, summary: v.summary, tag: v.tag })),
      ),
      ...collectStrings(landscapeBets.map((b) => ({ title: b.title, body: b.body }))),
      ...collectStrings(landscapeCopy),
      ...collectStrings(
        validationSteps.map((s) => ({
          title: s.title,
          does: s.does,
          measure: s.measure,
          success: s.successLooksLike,
          ifWrong: s.ifWrong,
          note: s.note,
        })),
      ),
      ...collectStrings(validationUnknowns.map((u) => u.text)),
      ...collectStrings(validationCopy),
    ]

    for (const raw of dataCopyStrings) {
      const stripped = stripWhitelistedFirst(raw)
      expect(
        BANNED_COMPARATIVE_RE.test(stripped),
        `Banned comparative word in copy: "${raw}"`,
      ).toBe(false)
    }

    const entries = await fs.readdir(SCENES_DIR)
    const sceneFiles = entries.filter((name) => /^(Landscape|Validation).*\.tsx$/.test(name))
    expect(sceneFiles.length).toBeGreaterThanOrEqual(2)

    const digitsWithUnitRe =
      /\b\d+\s+(?:conversations?|statements?|nbfcs?|vapt|reports?|days?|months?|files?|lakh|crore)\b/i

    for (const fileName of sceneFiles) {
      const src = await fs.readFile(path.join(SCENES_DIR, fileName), 'utf8')
      expect(digitsWithUnitRe.test(src), `Found hard-coded digits+unit in ${fileName}`).toBe(false)
    }
  })
})
