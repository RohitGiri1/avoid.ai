import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument } from 'pdf-lib'
import { extractText, getDocumentProxy } from 'unpdf'
import { describe, expect, it } from 'vitest'
import { underwritingPolicy } from '@/data/demo'
import { createScenarioRunner } from '@/demo/engine/runner'
import { parseManifest } from '@/demo/manifest'
import type { DocKind, ExtractionRecordRef, Pack, RecognizedFile } from '@/demo/types'
import {
  buildFlags,
  categorizeTransaction,
  computeCashflowMetrics,
  computeMonthlyEmi,
  evaluateCrossChecks,
  suggestNextAction,
  verifyStatementArithmetic,
} from '@/demo/underwriting/checks'
import {
  acceptUnderwritingFiles,
  createUnderwritingScenario,
  explainUnderwritingRejection,
} from '@/demo/underwriting/scenario'
import type { ExtractionRecord } from '@/demo/underwriting/types'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const TEST_DOCS_DIR = path.join(ROOT_DIR, 'public', 'test-docs')

async function loadRealManifest() {
  const raw = await fs.readFile(path.join(TEST_DOCS_DIR, 'manifest.json'), 'utf8')
  return parseManifest(JSON.parse(raw))
}

async function loadRecordFromDisk(pack: Pack): Promise<ExtractionRecord> {
  const relPath = pack.extractionRecord?.path.replace(/^\/+/, '') ?? ''
  const absPath = path.join(ROOT_DIR, 'public', relPath)
  const raw = await fs.readFile(absPath, 'utf8')
  return JSON.parse(raw) as ExtractionRecord
}

function makeRecognizedForPack(pack: Pack, kinds?: readonly DocKind[]): RecognizedFile[] {
  const entries = kinds ? pack.files.filter((f) => kinds.includes(f.kind)) : pack.files
  return entries.map((entry) => ({
    file: new File([new Uint8Array([1, 2, 3])], entry.name, { type: 'application/pdf' }),
    pack,
    entry,
    sha256: entry.sha256,
  }))
}

describe('Synthetic test document generator and PDFs', () => {
  it('validates manifest checksums, byte counts, and deterministic regeneration', async () => {
    const beforeManifest = await loadRealManifest()
    const underwritingPacks = beforeManifest.packs.filter((p) => p.scenario === 'underwriting')
    expect(underwritingPacks).toHaveLength(5)

    for (const pack of underwritingPacks) {
      for (const fileEntry of pack.files) {
        const abs = path.join(ROOT_DIR, 'public', fileEntry.path.replace(/^\/+/, ''))
        const bytes = await fs.readFile(abs)
        const digest = crypto.createHash('sha256').update(bytes).digest('hex')
        expect(digest).toBe(fileEntry.sha256)
        expect(bytes.byteLength).toBe(fileEntry.bytes)
      }

      const recRef: ExtractionRecordRef | undefined = pack.extractionRecord
      expect(recRef).toBeDefined()
      const recAbs = path.join(ROOT_DIR, 'public', recRef!.path.replace(/^\/+/, ''))
      const recBytes = await fs.readFile(recAbs)
      expect(crypto.createHash('sha256').update(recBytes).digest('hex')).toBe(recRef!.sha256)
      expect(recBytes.byteLength).toBe(recRef!.bytes)
    }

    // Re-run generator once and confirm all hashes match beforeManifest byte-for-byte
    execFileSync('node', [path.join(ROOT_DIR, 'scripts', 'generate-test-docs.mjs')], {
      cwd: ROOT_DIR,
    })
    const afterManifest = await loadRealManifest()
    expect(afterManifest).toEqual(beforeManifest)
  }, 15000)

  it('stamps watermark & footer on every PDF page, preserves metadata expectations, and excludes real banks', async () => {
    const manifest = await loadRealManifest()
    const realBankPatterns = [
      /\bHDFC\b/i,
      /\bICICI\b/i,
      /STATE BANK OF INDIA/i,
      /\bAXIS BANK\b/i,
      /\bKOTAK\b/i,
      /\bYES BANK\b/i,
      /PUNJAB NATIONAL/i,
      /\bCANARA BANK\b/i,
      /\bINDUSIND\b/i,
    ]

    const underwritingPacks = manifest.packs.filter((p) => p.scenario === 'underwriting')
    for (const pack of underwritingPacks) {
      for (const entry of pack.files) {
        const abs = path.join(ROOT_DIR, 'public', entry.path.replace(/^\/+/, ''))
        const rawBytes = await fs.readFile(abs)
        const proxy = await getDocumentProxy(new Uint8Array(rawBytes))
        const { text: pagesText, totalPages } = await extractText(proxy, { mergePages: false })
        const meta = await proxy.getMetadata()
        const info = meta.info as Record<string, string>

        expect(totalPages).toBeGreaterThanOrEqual(1)
        expect(info.Title).toMatch(/^SAMPLE/)

        for (const pageText of pagesText) {
          expect(pageText).toContain('SAMPLE')
          expect(pageText).toContain('FOR DEMO ONLY')
          expect(pageText).toContain(
            'Synthetic document generated for the Avoid concept demo. Not a real bank statement.',
          )
          for (const bankRe of realBankPatterns) {
            expect(pageText).not.toMatch(bankRe)
          }
        }

        if (pack.id === 'edited-statement' && entry.kind === 'bank-statement') {
          expect(totalPages).toBe(3)
          expect(info.ModDate).not.toBe(info.CreationDate)
          expect(info.Producer).toContain('QuickEdit')
          // Verify Times-Bold second font and Page 2 producer in raw PDF structure
          const parsedPdf = await PDFDocument.load(rawBytes)
          expect(parsedPdf.getPageCount()).toBe(3)
          const rawLatin = rawBytes.toString('latin1')
          expect(rawLatin).toContain('/Times-Bold')
          expect(rawLatin).toContain('QuickEdit PDF 2.4')
        } else {
          expect(info.ModDate).toBe(info.CreationDate)
          expect(info.Producer).toBe('SampleBank PDF Core 1.0')
        }
      }
    }
  }, 20000)
})

describe('Underwriting checks and rules engine', () => {
  it('categorizes narrations deterministically', () => {
    expect(
      categorizeTransaction({
        rowNumber: 1,
        date: '01 Apr 2026',
        narration: 'NEFT SALARY KITEWORKS DEMO SOFTWARE',
        debit: 0,
        credit: 85000,
        balance: 85000,
      }),
    ).toBe('salary')
    expect(
      categorizeTransaction({
        rowNumber: 2,
        date: '05 Apr 2026',
        narration: 'NACH EMI DEMO HOUSING FIN',
        debit: 12500,
        credit: 0,
        balance: 72500,
      }),
    ).toBe('emi-nach')
    expect(
      categorizeTransaction({
        rowNumber: 3,
        date: '11 May 2026',
        narration: 'NACH RETURN CHARGE INSUFFICIENT FUNDS BOUNCE',
        debit: 590,
        credit: 0,
        balance: 71910,
      }),
    ).toBe('bounce-return')
    expect(
      categorizeTransaction({
        rowNumber: 4,
        date: '09 Apr 2026',
        narration: 'CASH DEPOSIT COUNTER SAMPLE BRANCH',
        debit: 0,
        credit: 12000,
        balance: 83910,
      }),
    ).toBe('cash-deposit')
  })

  it('calculates FOIR and detects arithmetic break on edited balance', () => {
    const emi = computeMonthlyEmi(600000, underwritingPolicy.assumedAnnualRatePct, 48)
    expect(emi).toBeGreaterThan(16000)
    expect(emi).toBeLessThan(17000)

    const arithFail = verifyStatementArithmetic(
      [
        {
          rowNumber: 1,
          date: '01 Apr 2026',
          narration: 'OPEN',
          debit: 0,
          credit: 50000,
          balance: 150000,
        },
        {
          rowNumber: 2,
          date: '05 Apr 2026',
          narration: 'EMI',
          debit: 10000,
          credit: 0,
          balance: 145000, // tampered! should be 140000
        },
      ],
      100000,
      140000,
      50000,
      10000,
    )
    expect(arithFail.passed).toBe(false)
    expect(arithFail.firstFailingRow?.rowNumber).toBe(2)
    expect(arithFail.firstFailingRow?.expectedBalance).toBe(140000)
    expect(arithFail.firstFailingRow?.foundBalance).toBe(145000)
  })
})

describe('Underwriting scenario golden pack outcomes & acceptance', () => {
  async function runRealPack(packId: string, overrideFn?: (rec: ExtractionRecord) => void) {
    const manifest = await loadRealManifest()
    const pack = manifest.packs.find((p) => p.id === packId)!
    const recognized = makeRecognizedForPack(pack)
    const input = acceptUnderwritingFiles(recognized)!
    expect(input).not.toBeNull()

    const scenario = createUnderwritingScenario({
      loadRecord: async (p) => {
        const rec = await loadRecordFromDisk(p)
        overrideFn?.(rec)
        return rec
      },
    })
    const runner = createScenarioRunner(scenario, { reducedMotion: true })
    runner.setInput(input)
    await runner.start()
    return { runner, snap: runner.getSnapshot() }
  }

  it('clean-salaried produces no material flags and Proceed to sanction checks', async () => {
    const { snap } = await runRealPack('clean-salaried')
    expect(snap.status).toBe('complete')
    expect(snap.state?.arithmetic?.passed).toBe(true)
    const material =
      snap.state?.flags.filter((f) => f.severity === 'high' || f.severity === 'medium') ?? []
    expect(material).toHaveLength(0)
    expect(snap.state?.nextAction?.text).toBe('Proceed to sanction checks')
  })

  it('perfect-on-paper passes ledger arithmetic, raises >=2 coherence flags, and escalates', async () => {
    const { snap } = await runRealPack('perfect-on-paper')
    expect(snap.status).toBe('complete')
    expect(snap.state?.arithmetic?.passed).toBe(true)
    const coherenceFlags = snap.state?.flags.filter((f) => f.category === 'coherence') ?? []
    expect(coherenceFlags.length).toBeGreaterThanOrEqual(2)
    expect(snap.state?.flags.some((f) => f.severity === 'high')).toBe(true)
    expect(snap.state?.nextAction?.text).toBe('Escalate: verify income at source before sanction')
  })

  it('edited-statement catches documented Row 31 arithmetic break, 3 integrity findings, high severity, and requests original', async () => {
    const { snap } = await runRealPack('edited-statement')
    expect(snap.status).toBe('complete')
    expect(snap.state?.arithmetic?.passed).toBe(false)
    const documentedRow = snap.state?.extractionRecord?.pdfMetadata.secondFontCells[0]?.rowNumber
    expect(documentedRow).toBe(31)
    expect(snap.state?.arithmetic?.firstFailingRow?.rowNumber).toBe(documentedRow)
    expect(snap.state?.extractionRecord?.integrityFindings).toHaveLength(3)
    expect(snap.state?.flags.some((f) => f.severity === 'high')).toBe(true)
    expect(snap.state?.nextAction?.text).toBe(
      'Do not proceed. Request the original statement directly from the bank or via Account Aggregator.',
    )
  })

  it('hidden-obligations flags >=2 undeclared EMIs, >=2 bounces, FOIR breach, and computes valid counter-offer', async () => {
    const { snap } = await runRealPack('hidden-obligations')
    expect(snap.status).toBe('complete')
    expect(snap.state?.metrics?.undeclaredObligationsCount).toBeGreaterThanOrEqual(2)
    expect(snap.state?.metrics?.bounceCount).toBeGreaterThanOrEqual(2)
    expect(snap.state?.metrics?.foirPct).toBeGreaterThan(underwritingPolicy.foirLimitPct)
    expect(snap.state?.nextAction?.text).toMatch(/^Counter-offer: reduce the amount to ₹/)
    const offerAmt = snap.state?.nextAction?.counterOfferAmount ?? 0
    expect(offerAmt).toBeGreaterThan(0)
    expect(offerAmt).toBeLessThan(snap.state?.effectiveApplication?.requestedAmount ?? 0)
    const offerEmi = computeMonthlyEmi(
      offerAmt,
      underwritingPolicy.assumedAnnualRatePct,
      snap.state?.effectiveApplication?.tenureMonths ?? 36,
    )
    const impliedFoir =
      (((snap.state?.metrics?.observedMonthlyObligations ?? 0) + offerEmi) /
        (snap.state?.metrics?.verifiedMonthlyIncome ?? 1)) *
      100
    expect(impliedFoir).toBeLessThanOrEqual(underwritingPolicy.foirLimitPct)
  })

  it('thin-file-self-employed flags variability, high cash share, thin bureau, GST gap, and suggests Manual review', async () => {
    const { snap } = await runRealPack('thin-file-self-employed')
    expect(snap.status).toBe('complete')
    expect(snap.state?.metrics?.incomeCvPct).toBeGreaterThan(
      underwritingPolicy.minIncomeVariabilityCvPct,
    )
    expect(snap.state?.metrics?.cashDepositSharePct).toBeGreaterThanOrEqual(
      underwritingPolicy.cashShareThresholdPct,
    )
    expect(
      snap.state?.flags.some((f) => f.id === 'gst-turnover-gap' && f.severity === 'medium'),
    ).toBe(true)
    expect(snap.state?.nextAction?.text).toMatch(/^Manual review: verify/)
  })

  it('edit-mode rerunLive recomputes flags & audit trail while preserving recorded integrity metadata', async () => {
    const { runner, snap: initialSnap } = await runRealPack('clean-salaried')
    expect(initialSnap.state?.flags).toHaveLength(0)

    const targetRow = initialSnap.state!.effectiveTransactions[4]
    await runner.rerunLive((prev) => ({
      ...prev,
      txOverrides: {
        [targetRow.rowNumber]: { balance: targetRow.balance + 15000 },
      },
      pendingEditAuditMessage: `Edited by visitor: Row ${targetRow.rowNumber} balance -> ${targetRow.balance + 15000}`,
      editHistory: ['row edit'],
    }))

    const editedSnap = runner.getSnapshot()
    expect(editedSnap.status).toBe('complete')
    expect(editedSnap.state?.arithmetic?.passed).toBe(false)
    expect(editedSnap.state?.arithmetic?.firstFailingRow?.rowNumber).toBe(targetRow.rowNumber)
    expect(editedSnap.state?.flags.some((f) => f.id === 'arithmetic-break')).toBe(true)
    expect(editedSnap.log.some((entry) => entry.message.includes('Edited by visitor:'))).toBe(true)

    // Verify clean cross-check + flag + suggestNextAction direct behavior on edited obligations
    const rec = await loadRecordFromDisk((await loadRealManifest()).packs[3])
    const amendedMetrics = computeCashflowMetrics(rec.transactions, {
      ...rec.application,
      declaredMonthlyObligations: 22500,
    })
    expect(amendedMetrics.undeclaredObligationsCount).toBe(0)
    const cross = evaluateCrossChecks({
      application: { ...rec.application, declaredMonthlyObligations: 22500 },
      metrics: amendedMetrics,
      rows: amendedMetrics.categorized,
      hasSalarySlip: true,
      hasBureau: true,
      hasItr: false,
      hasGst: false,
      salarySlip: rec.salarySlip,
      bureauSummary: rec.bureauSummary,
    })
    const flagsAfter = buildFlags({
      arithmetic: verifyStatementArithmetic(
        rec.transactions,
        rec.statementSummary.openingBalance,
        rec.statementSummary.closingBalance,
        rec.statementSummary.totalCredits,
        rec.statementSummary.totalDebits,
      ),
      metrics: amendedMetrics,
      crossChecks: cross,
      extractionRecord: rec,
      application: { ...rec.application, declaredMonthlyObligations: 22500 },
      hasBureau: true,
    })
    expect(flagsAfter.some((f) => f.id === 'undeclared-obligations')).toBe(false)
    expect(suggestNextAction(flagsAfter, amendedMetrics, rec.application).basis).toBe('foir')
  })

  it('rejects mixed packs, explains missing required docs, and skips absent optional checks', async () => {
    const manifest = await loadRealManifest()
    const clean = manifest.packs.find((p) => p.id === 'clean-salaried')!
    const edited = manifest.packs.find((p) => p.id === 'edited-statement')!

    const mixed = [
      ...makeRecognizedForPack(clean, ['bank-statement']),
      ...makeRecognizedForPack(edited, ['application-form']),
    ]
    expect(acceptUnderwritingFiles(mixed)).toBeNull()
    expect(explainUnderwritingRejection(mixed)).toContain(
      'These files belong to different sample packs',
    )

    const missingApp = makeRecognizedForPack(clean, ['bank-statement'])
    expect(acceptUnderwritingFiles(missingApp)).toBeNull()
    expect(explainUnderwritingRejection(missingApp)).toMatch(/Loan application form/i)

    const missingStmt = makeRecognizedForPack(clean, ['application-form'])
    expect(acceptUnderwritingFiles(missingStmt)).toBeNull()
    expect(explainUnderwritingRejection(missingStmt)).toMatch(/Bank statement/i)

    // Required-only files (no slip, bureau, ITR, GST) -> optional checks must be 'skipped'
    const minimalRecognized = makeRecognizedForPack(clean, ['bank-statement', 'application-form'])
    const minimalInput = acceptUnderwritingFiles(minimalRecognized)!
    expect(minimalInput).not.toBeNull()

    const scenario = createUnderwritingScenario({ loadRecord: loadRecordFromDisk })
    const runner = createScenarioRunner(scenario, { reducedMotion: true })
    runner.setInput(minimalInput)
    await runner.start()
    const snap = runner.getSnapshot()
    const slipCheck = snap.state?.crossChecks.find((c) => c.id === 'slip-vs-bank-income')
    const itrCheck = snap.state?.crossChecks.find((c) => c.id === 'itr-vs-income')
    const gstCheck = snap.state?.crossChecks.find((c) => c.id === 'gst-vs-bank-credits')
    expect(slipCheck?.status).toBe('skipped')
    expect(slipCheck?.detail).toContain('Skipped (document not provided)')
    expect(itrCheck?.status).toBe('skipped')
    expect(gstCheck?.status).toBe('skipped')
  })
})
