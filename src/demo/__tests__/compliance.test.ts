import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractText, getDocumentProxy } from 'unpdf'
import { describe, expect, it } from 'vitest'
import { DEMO_AS_OF } from '@/data/demo'
import {
  addDaysIso,
  buildComplianceTasks,
  checkObligationsApplicability,
  comparePolicyObligations,
  diffDaysIso,
  satisfiesRequirement,
} from '@/demo/compliance/checks'
import {
  acceptComplianceFiles,
  createComplianceScenario,
  explainComplianceRejection,
} from '@/demo/compliance/scenario'
import type { ComplianceExtractionRecord } from '@/demo/compliance/types'
import { createScenarioRunner } from '@/demo/engine/runner'
import { parseManifest } from '@/demo/manifest'
import type { DocKind, Pack, RecognizedFile } from '@/demo/types'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const TEST_DOCS_DIR = path.join(ROOT_DIR, 'public', 'test-docs')

async function loadComplianceManifest() {
  const raw = await fs.readFile(path.join(TEST_DOCS_DIR, 'manifest.json'), 'utf8')
  const parsed = parseManifest(JSON.parse(raw))
  return {
    manifest: parsed,
    packs: parsed.packs.filter((p) => p.scenario === 'compliance'),
  }
}

async function loadComplianceRecord(pack: Pack): Promise<ComplianceExtractionRecord> {
  const rel = pack.extractionRecord?.path.replace(/^\/+/, '') ?? ''
  const raw = await fs.readFile(path.join(ROOT_DIR, 'public', rel), 'utf8')
  return JSON.parse(raw) as ComplianceExtractionRecord
}

function makeRecognized(
  pack: Pack,
  filterFn?: (entry: Pack['files'][number]) => boolean,
): RecognizedFile[] {
  const entries = filterFn ? pack.files.filter(filterFn) : pack.files
  return entries.map((entry) => ({
    file: new File([new Uint8Array([1, 2, 3])], entry.name, { type: 'application/pdf' }),
    pack,
    entry,
    sha256: entry.sha256,
  }))
}

describe('Fictional compliance PDF generator and manifest', () => {
  it('validates 4 compliance packs, checksums, amendment role exclusively in Pack D, and determinism', async () => {
    const { packs } = await loadComplianceManifest()
    expect(packs).toHaveLength(4)
    expect(packs.map((p) => p.id)).toEqual([
      'kyc-refresh',
      'incident-reporting',
      'ai-vendor-governance',
      'amendment-change',
    ])

    for (const pack of packs) {
      for (const entry of pack.files) {
        const abs = path.join(ROOT_DIR, 'public', entry.path.replace(/^\/+/, ''))
        const bytes = await fs.readFile(abs)
        expect(crypto.createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256)
        expect(bytes.byteLength).toBe(entry.bytes)
        if (pack.id === 'amendment-change' && entry.name.endsWith('-amendment.pdf')) {
          expect(entry.role).toBe('amendment')
        } else {
          expect(entry.role).not.toBe('amendment')
        }
      }

      expect(pack.extractionRecord).toBeDefined()
      const recAbs = path.join(ROOT_DIR, 'public', pack.extractionRecord!.path.replace(/^\/+/, ''))
      const recBytes = await fs.readFile(recAbs)
      expect(crypto.createHash('sha256').update(recBytes).digest('hex')).toBe(
        pack.extractionRecord!.sha256,
      )
    }

    execFileSync('node', [path.join(ROOT_DIR, 'scripts', 'generate-test-docs.mjs')], {
      cwd: ROOT_DIR,
    })
    const after = await loadComplianceManifest()
    expect(after.packs).toEqual(packs)
  }, 15000)

  it('stamps fictional watermark & footer on every PDF page, fixes metadata, and excludes real regulator names', async () => {
    const { packs } = await loadComplianceManifest()
    const realRegulatorPatterns = [
      /\bRBI\b/i,
      /Reserve Bank/i,
      /\bSEBI\b/i,
      /\bIRDAI\b/i,
      /\bPFRDA\b/i,
      /\bNHB\b/i,
      /\bNABARD\b/i,
    ]

    for (const pack of packs) {
      for (const entry of pack.files) {
        const rawBytes = await fs.readFile(
          path.join(ROOT_DIR, 'public', entry.path.replace(/^\/+/, '')),
        )
        const proxy = await getDocumentProxy(new Uint8Array(rawBytes))
        const { text: pagesText, totalPages } = await extractText(proxy, { mergePages: false })
        const meta = await proxy.getMetadata()
        const info = meta.info as Record<string, string>

        expect(totalPages).toBeGreaterThanOrEqual(1)
        expect(info.Title).toMatch(/^SAMPLE/)
        expect(info.CreationDate).toBe(info.ModDate)
        expect(info.Author).toBe('Sample Regulatory Authority (fictional)')

        for (const pageText of pagesText) {
          expect(pageText).toContain('FICTIONAL SAMPLE')
          expect(pageText).toContain('NOT A REAL REGULATORY DOCUMENT')
          expect(pageText).toContain(
            'Fictional document generated for the Avoid concept demo. Not legal advice.',
          )
          for (const pat of realRegulatorPatterns) {
            expect(pageText).not.toMatch(pat)
          }
        }
      }
    }
  }, 20000)
})

describe('Compliance rules, boundary comparators, and fixed demo clock guard', () => {
  it('never reads runtime wall-clock (new Date / Date.now) inside src/demo/compliance/', async () => {
    const compDir = path.join(ROOT_DIR, 'src', 'demo', 'compliance')
    const files = await fs.readdir(compDir)
    for (const file of files) {
      if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue
      const content = await fs.readFile(path.join(compDir, file), 'utf8')
      expect(content).not.toMatch(/\bnew\s+Date\b/)
      expect(content).not.toMatch(/\bDate\.now\b/)
    }
  })

  it('evaluates requirement boundaries, due-soon boundary, and effective-after-demo-date checks', () => {
    expect(satisfiesRequirement({ kind: 'max-years', value: 2 }, 2)).toBe(true)
    expect(satisfiesRequirement({ kind: 'max-years', value: 2 }, 3)).toBe(false)
    expect(satisfiesRequirement({ kind: 'min-years', value: 5 }, 5)).toBe(true)
    expect(satisfiesRequirement({ kind: 'min-years', value: 5 }, 4)).toBe(false)
    expect(satisfiesRequirement({ kind: 'max-hours', value: 6 }, 6)).toBe(true)
    expect(satisfiesRequirement({ kind: 'max-days', value: 7 }, 7)).toBe(true)
    expect(satisfiesRequirement({ kind: 'exists' }, true)).toBe(true)
    expect(satisfiesRequirement({ kind: 'exists' }, false)).toBe(false)
    expect(satisfiesRequirement({ kind: 'exists' }, null)).toBe(false)

    // ISO date arithmetic matches exact due-soon boundary (<= 14 days from DEMO_AS_OF)
    expect(addDaysIso('2026-11-01', 21)).toBe('2026-11-22')
    expect(diffDaysIso(DEMO_AS_OF, '2026-11-29')).toBe(14)

    const futureOb = checkObligationsApplicability(
      [
        {
          id: 'ob-future',
          clauseRef: 'C-1',
          title: 'Future obligation',
          summary: 'Effective later',
          topic: 'future',
          appliesTo: ['Middle'],
          requirement: { kind: 'exists' },
          policyKey: 'futureKey',
          ownerFunction: 'Compliance',
          effectiveDate: '2026-12-01',
          graceDays: 30,
          whyItMatters: 'Test',
          wasAmended: false,
        },
      ],
      'Middle',
      DEMO_AS_OF,
    )
    expect(futureOb[0].applies).toBe(false)
    expect(futureOb[0].reason).toContain('Effective after demo date')

    const tasks = buildComplianceTasks(
      [
        {
          obligationId: 't-14',
          clauseRef: 'C-14',
          title: 'Due at exactly 14 days',
          topic: 't',
          policyKey: 'k1',
          applies: true,
          outcome: 'weaker',
          requiredText: 'Max 7d',
          policyText: '14d',
          policyQuote: 'q',
          sectionTitle: 'Sec',
          whyItMatters: 'w',
          ownerFunction: 'Compliance',
          effectiveDate: '2026-10-30',
          graceDays: 30, // due 2026-11-29 => +14d from 2026-11-15
          wasAmended: false,
          rawPolicyValue: 14,
        },
        {
          obligationId: 't-15',
          clauseRef: 'C-15',
          title: 'Due at 15 days',
          topic: 't2',
          policyKey: 'k2',
          applies: true,
          outcome: 'weaker',
          requiredText: 'Max 7d',
          policyText: '15d',
          policyQuote: 'q',
          sectionTitle: 'Sec',
          whyItMatters: 'w',
          ownerFunction: 'Risk',
          effectiveDate: '2026-10-31',
          graceDays: 30, // due 2026-11-30 => +15d from 2026-11-15
          wasAmended: false,
          rawPolicyValue: 15,
        },
      ],
      DEMO_AS_OF,
    )
    const due14 = tasks.find((t) => t.obligationId === 't-14')!
    const due15 = tasks.find((t) => t.obligationId === 't-15')!
    expect(due14.status).toBe('Due soon')
    expect(due15.status).toBe('Upcoming')

    // Smoke test comparator null -> Missing
    const missingCmp = comparePolicyObligations(
      checkObligationsApplicability(
        [
          {
            id: 'ob-m',
            clauseRef: 'C-M',
            title: 'Retention',
            summary: 's',
            topic: 'retention',
            appliesTo: ['Middle'],
            requirement: { kind: 'min-years', value: 5 },
            policyKey: 'retKey',
            ownerFunction: 'Operations',
            effectiveDate: '2026-10-01',
            graceDays: 30,
            whyItMatters: 'w',
            wasAmended: false,
          },
        ],
        'Middle',
        DEMO_AS_OF,
      ),
      [
        {
          id: 's1',
          title: 'Retention',
          topic: 'retention',
          text: 'None',
          values: { retKey: null },
        },
      ],
    )
    expect(missingCmp[0].outcome).toBe('missing')
  })
})

describe('Compliance scenario golden pack outcomes, edit mode & layer switches', () => {
  async function runPack(packId: string, opts?: { includeAmendment?: boolean }) {
    const { packs } = await loadComplianceManifest()
    const pack = packs.find((p) => p.id === packId)!
    const recognized = makeRecognized(pack, (entry) =>
      opts?.includeAmendment === false ? entry.role !== 'amendment' : true,
    )
    const input = acceptComplianceFiles(recognized)!
    expect(input).not.toBeNull()

    let loadCalls = 0
    const scenario = createComplianceScenario({
      loadRecord: async (p) => {
        loadCalls += 1
        return await loadComplianceRecord(p)
      },
    })
    const runner = createScenarioRunner(scenario, { reducedMotion: true })
    runner.setInput(input)
    await runner.start()
    return { runner, snap: runner.getSnapshot(), getLoadCalls: () => loadCalls }
  }

  it('kyc-refresh: Middle has 1 weaker + 1 missing + 2 aligned; Base has fewer applicable & 0 gaps', async () => {
    const { runner, snap } = await runPack('kyc-refresh')
    expect(snap.status).toBe('complete')
    const cmps = snap.state!.comparisons
    expect(cmps).toHaveLength(4)
    expect(cmps.filter((c) => c.outcome === 'aligned')).toHaveLength(2)
    expect(cmps.filter((c) => c.outcome === 'weaker')).toHaveLength(1)
    expect(cmps.filter((c) => c.outcome === 'missing')).toHaveLength(1)
    expect(snap.state!.tasks).toHaveLength(2)

    await runner.rerunLive({
      layer: 'Base',
      pendingAuditMessages: ['NBFC layer switched: Middle -> Base'],
    })
    const baseSnap = runner.getSnapshot()
    expect(baseSnap.state!.comparisons).toHaveLength(2)
    expect(baseSnap.state!.comparisons.every((c) => c.outcome === 'aligned')).toBe(true)
    expect(baseSnap.state!.tasks).toHaveLength(0)
    expect(baseSnap.state!.suggestion?.text).toBe('No action required for this layer')
  })

  it('incident-reporting: Middle/Upper flag weaker reporting window & aligned officer; Base exempt', async () => {
    const { runner, snap, getLoadCalls } = await runPack('incident-reporting')
    expect(getLoadCalls()).toBe(1)
    expect(snap.state!.comparisons).toHaveLength(2)
    expect(snap.state!.comparisons.filter((c) => c.outcome === 'weaker')).toHaveLength(1)
    expect(snap.state!.comparisons.filter((c) => c.outcome === 'aligned')).toHaveLength(1)
    expect(snap.state!.tasks[0].dueDate).toBe('2026-10-31')
    expect(snap.state!.tasks[0].status).toBe('Overdue')

    await runner.rerunLive({
      layer: 'Base',
      pendingAuditMessages: ['NBFC layer switched: Middle -> Base'],
    })
    expect(getLoadCalls()).toBe(1) // recordedCircular read did NOT re-run
    const baseSnap = runner.getSnapshot()
    expect(baseSnap.state!.applicability.every((a) => !a.applies)).toBe(true)
    expect(baseSnap.state!.tasks).toHaveLength(0)
    expect(baseSnap.state!.suggestion?.text).toBe('No action required for this layer')

    await runner.rerunLive({
      layer: 'Upper',
      pendingAuditMessages: ['NBFC layer switched: Base -> Upper'],
    })
    expect(getLoadCalls()).toBe(1)
    expect(runner.getSnapshot().state!.comparisons).toHaveLength(2)
  })

  it('ai-vendor-governance: Missing inventory & explanation logging (Middle/Upper), Aligned review; Base omits logging', async () => {
    const { runner, snap } = await runPack('ai-vendor-governance')
    expect(snap.state!.comparisons).toHaveLength(3)
    expect(snap.state!.comparisons.find((c) => c.policyKey === 'aiReviewMaxYears')?.outcome).toBe(
      'aligned',
    )
    expect(
      snap.state!.comparisons.find((c) => c.policyKey === 'aiVendorInventoryMaintained')?.outcome,
    ).toBe('missing')
    expect(
      snap.state!.comparisons.find((c) => c.policyKey === 'automatedDecisionExplanationLogged')
        ?.outcome,
    ).toBe('missing')

    await runner.rerunLive({ layer: 'Base', pendingAuditMessages: ['Layer switched'] })
    const baseSnap = runner.getSnapshot()
    expect(baseSnap.state!.comparisons).toHaveLength(2)
    const loggingApp = baseSnap.state!.applicability.find(
      (a) => a.obligation.policyKey === 'automatedDecisionExplanationLogged',
    )
    expect(loggingApp?.applies).toBe(false)
  })

  it('amendment-change: aligned with original only; outdated after amendment with computed due date from amendment', async () => {
    const origOnly = await runPack('amendment-change', { includeAmendment: false })
    expect(origOnly.snap.state!.comparisons).toHaveLength(2)
    expect(origOnly.snap.state!.comparisons.every((c) => c.outcome === 'aligned')).toBe(true)
    expect(origOnly.snap.state!.diffs).toHaveLength(0)

    const withAmd = await runPack('amendment-change', { includeAmendment: true })
    const state = withAmd.snap.state!
    expect(state.diffs).toHaveLength(1)
    expect(state.diffs[0].requirementDiff).toBe('Max 15 day(s) -> Max 7 day(s)')
    expect(state.diffs[0].effectiveDateDiff).toBe('2026-07-01 -> 2026-11-01')

    const outdated = state.comparisons.find((c) => c.obligationId === 'ob-amd-response')!
    expect(outdated.outcome).toBe('outdated')
    expect(state.tasks).toHaveLength(1)
    expect(state.tasks[0].dueDate).toBe('2026-11-22')
    expect(state.tasks[0].status).toBe('Due soon')
  })

  it('edit mode recomputes gaps cleanly and rejects mixed/missing packs', async () => {
    const { packs } = await loadComplianceManifest()
    const kyc = packs.find((p) => p.id === 'kyc-refresh')!
    const inc = packs.find((p) => p.id === 'incident-reporting')!

    const mixed = [
      ...makeRecognized(kyc, (e) => e.kind === ('circular' as DocKind)),
      ...makeRecognized(inc, (e) => e.kind === ('policy' as DocKind)),
    ]
    expect(acceptComplianceFiles(mixed)).toBeNull()
    expect(explainComplianceRejection(mixed)).toContain(
      'These files belong to different sample packs',
    )

    const missingPolicy = makeRecognized(kyc, (e) => e.kind === 'circular')
    expect(acceptComplianceFiles(missingPolicy)).toBeNull()
    expect(explainComplianceRejection(missingPolicy)).toMatch(/Internal NBFC policy/i)

    const missingCircular = makeRecognized(kyc, (e) => e.kind === 'policy')
    expect(acceptComplianceFiles(missingCircular)).toBeNull()
    expect(explainComplianceRejection(missingCircular)).toMatch(/Original regulatory circular/i)

    // Edit mode on Pack A (kyc-refresh)
    const { runner } = await runPack('kyc-refresh')
    await runner.rerunLive((prev) => ({
      ...prev,
      policyValueOverrides: { highRiskRefreshYears: 2, verificationLogRetentionYears: 5 },
      pendingAuditMessages: ['Edited by visitor: compliant'],
      editHistory: ['edit1'],
    }))
    expect(runner.getSnapshot().state!.tasks).toHaveLength(0)

    await runner.rerunLive((prev) => ({
      ...prev,
      policyValueOverrides: { ...prev.policyValueOverrides, verificationLogRetentionYears: null },
      pendingAuditMessages: ['Edited by visitor: null'],
      editHistory: ['edit1', 'edit2'],
    }))
    const logCmp = runner
      .getSnapshot()
      .state!.comparisons.find((c) => c.policyKey === 'verificationLogRetentionYears')
    expect(logCmp?.outcome).toBe('missing')
  })
})
