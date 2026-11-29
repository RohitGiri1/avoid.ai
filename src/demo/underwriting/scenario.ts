import { shortHash } from '@/demo/recognition'
import type { AuditEntry, Pack, RecognizedFile, ScenarioDef } from '@/demo/types'
import {
  applyApplicationOverrides,
  applyTransactionOverrides,
  buildConceptSummary,
  buildFlags,
  computeCashflowMetrics,
  evaluateCrossChecks,
  fetchAndVerifyExtractionRecord,
  formatInrDisplay,
  suggestNextAction,
  verifyStatementArithmetic,
} from '@/demo/underwriting/checks'
import type {
  ExtractionRecord,
  UnderwritingInput,
  UnderwritingState,
} from '@/demo/underwriting/types'

export function acceptUnderwritingFiles(
  recognized: readonly RecognizedFile[],
): UnderwritingInput | null {
  if (recognized.length === 0) return null

  const packIds = new Set(recognized.map((item) => item.pack.id))
  if (packIds.size > 1) return null

  const hasStatement = recognized.some((item) => item.entry.kind === 'bank-statement')
  const hasApplication = recognized.some((item) => item.entry.kind === 'application-form')
  if (!hasStatement || !hasApplication) return null

  return {
    packId: recognized[0].pack.id,
    recognized,
    txOverrides: {},
    applicationOverrides: {},
    editHistory: [],
  }
}

export function explainUnderwritingRejection(recognized: readonly RecognizedFile[]): string | null {
  if (recognized.length === 0) return null

  const packIds = Array.from(new Set(recognized.map((item) => item.pack.id)))
  if (packIds.length > 1) {
    return 'These files belong to different sample packs. Please select documents from a single pack only.'
  }

  const hasStatement = recognized.some((item) => item.entry.kind === 'bank-statement')
  if (!hasStatement) {
    return 'Missing required document: Bank statement (bank-statement). Underwriting needs the six-month transaction ledger to verify arithmetic and cashflows.'
  }

  const hasApplication = recognized.some((item) => item.entry.kind === 'application-form')
  if (!hasApplication) {
    return 'Missing required document: Loan application form (application-form). Underwriting needs declared income, obligations, and requested terms to compare against statement inflows.'
  }

  return null
}

export interface UnderwritingScenarioOptions {
  loadRecord?: (pack: Pack) => Promise<ExtractionRecord>
}

interface InternalUnderwritingState extends UnderwritingState {
  latestEditNote?: string
}

export function createUnderwritingScenario(
  options: UnderwritingScenarioOptions = {},
): ScenarioDef<UnderwritingInput, InternalUnderwritingState> {
  const loadRecord = options.loadRecord ?? fetchAndVerifyExtractionRecord

  return {
    id: 'underwriting',
    title: 'Avoid Underwrite',
    banner: 'Concept demo. Sample data only. Your files stay in your browser.',
    accepts: acceptUnderwritingFiles,
    explainRejection: explainUnderwritingRejection,
    initialState: (input) => {
      const primaryPack = input.recognized[0]?.pack
      const kinds = new Set(input.recognized.map((item) => item.entry.kind))
      return {
        packId: input.packId,
        packTitle: primaryPack?.title ?? input.packId,
        persona: primaryPack?.persona ?? '',
        fileLabels: input.recognized.map(
          (item) => `${item.entry.name} (${item.entry.kind}, ${shortHash(item.sha256)})`,
        ),
        optionalDocs: {
          hasSalarySlip: kinds.has('salary-slip'),
          hasBureau: kinds.has('bureau-summary'),
          hasItr: kinds.has('itr-summary'),
          hasGst: kinds.has('gst-summary'),
        },
        extractionRecord: null,
        effectiveTransactions: [],
        effectiveApplication: null,
        arithmetic: null,
        metrics: null,
        crossChecks: [],
        flags: [],
        conceptSummary: '',
        nextAction: null,
        analystDecision: null,
        editCount: input.editHistory.length,
        editHistory: input.editHistory,
        latestEditNote: undefined,
      }
    },
    steps: [
      {
        id: 'documents-received',
        label: 'Documents received',
        kind: 'recorded',
        actor: 'none',
        durationMs: 320,
        run: () => ({}),
        log: (state) => [
          {
            atMs: 0,
            stepId: 'documents-received',
            actor: 'none',
            tag: 'recorded',
            message: `Received ${state.fileLabels.length} verified sample file(s): ${state.fileLabels.join(' · ')}`,
          },
        ],
      },
      {
        id: 'documents-read',
        label: 'Documents read',
        kind: 'recorded',
        actor: 'code',
        durationMs: 650,
        run: async (_state, input) => {
          const pack = input.recognized[0]?.pack
          if (!pack) {
            throw new Error('No sample pack selected.')
          }
          const record = await loadRecord(pack)
          const categorizedInitial = record.transactions.map((row) => ({
            ...row,
            category: 'other' as const,
          }))
          return {
            extractionRecord: record,
            effectiveTransactions: categorizedInitial,
            effectiveApplication: record.application,
          }
        },
        log: (state) => {
          const rec = state.extractionRecord
          const rowCount = rec?.transactions.length ?? 0
          return [
            {
              atMs: 0,
              stepId: 'documents-read',
              actor: 'code',
              tag: 'recorded',
              message: `Verified extraction record for "${state.packId}" (${rowCount} transactions across ${rec?.pdfMetadata.pageCount ?? 1} statement pages).`,
            },
          ]
        },
      },
      {
        id: 'arithmetic-verified',
        label: 'Statement arithmetic verified',
        kind: 'live',
        actor: 'code',
        durationMs: 520,
        run: (state, input) => {
          const record = state.extractionRecord
          if (!record) {
            throw new Error('Extraction record unavailable for live arithmetic check.')
          }
          const effectiveRows = applyTransactionOverrides(record.transactions, input.txOverrides)
          const arithmetic = verifyStatementArithmetic(
            effectiveRows,
            record.statementSummary.openingBalance,
            record.statementSummary.closingBalance,
            record.statementSummary.totalCredits,
            record.statementSummary.totalDebits,
          )
          return {
            effectiveTransactions: effectiveRows.map((row) => ({
              ...row,
              category: 'other',
            })),
            arithmetic,
            editCount: input.editHistory.length,
            editHistory: input.editHistory,
            latestEditNote: input.pendingEditAuditMessage,
          }
        },
        log: (state) => {
          const entries: AuditEntry[] = []
          if (state.latestEditNote) {
            entries.push({
              atMs: 0,
              stepId: 'visitor-edit',
              actor: 'human',
              message: state.latestEditNote,
            })
          }
          const a = state.arithmetic
          const msg = a?.passed
            ? `Running balance verified across all ${a.rowStatuses.length} rows; summary closing ${formatInrDisplay(a.statedClosing)} reconciles.`
            : a?.firstFailingRow
              ? `Arithmetic break at Row ${a.firstFailingRow.rowNumber} (${a.firstFailingRow.date}): expected ${formatInrDisplay(a.firstFailingRow.expectedBalance)}, found ${formatInrDisplay(a.firstFailingRow.foundBalance)}.`
              : `Summary totals do not reconcile (computed ${formatInrDisplay(a?.computedClosing ?? 0)} vs stated ${formatInrDisplay(a?.statedClosing ?? 0)}).`
          entries.push({
            atMs: 0,
            stepId: 'arithmetic-verified',
            actor: 'code',
            tag: 'live',
            message: msg,
          })
          return entries
        },
      },
      {
        id: 'income-obligations',
        label: 'Income & obligations estimated',
        kind: 'live',
        actor: 'code',
        durationMs: 520,
        run: (state, input) => {
          const record = state.extractionRecord
          if (!record) throw new Error('Extraction record missing.')
          const rows = applyTransactionOverrides(record.transactions, input.txOverrides)
          const app = applyApplicationOverrides(record.application, input.applicationOverrides)
          const metrics = computeCashflowMetrics(rows, app)
          return {
            effectiveTransactions: metrics.categorized,
            effectiveApplication: app,
            metrics,
          }
        },
        log: (state) => {
          const m = state.metrics
          return [
            {
              atMs: 0,
              stepId: 'income-obligations',
              actor: 'code',
              tag: 'live',
              message: m
                ? `Verified income ${formatInrDisplay(m.verifiedMonthlyIncome)}/mo · Observed EMI ${formatInrDisplay(m.observedMonthlyObligations)}/mo · Bounces ${m.bounceCount} · Cash ${m.cashDepositSharePct}% · FOIR ${m.foirPct}% (limit ${m.foirLimitPct}%).`
                : 'Cashflow metrics computed.',
            },
          ]
        },
      },
      {
        id: 'sources-cross-checked',
        label: 'Sources cross-checked',
        kind: 'live',
        actor: 'code',
        durationMs: 480,
        run: (state) => {
          const record = state.extractionRecord
          const app = state.effectiveApplication
          const metrics = state.metrics
          if (!record || !app || !metrics) {
            throw new Error('Missing metrics for cross-source check.')
          }
          const crossChecks = evaluateCrossChecks({
            application: app,
            metrics,
            rows: state.effectiveTransactions,
            salarySlip: record.salarySlip,
            itrSummary: record.itrSummary,
            gstSummary: record.gstSummary,
            bureauSummary: record.bureauSummary,
            hasSalarySlip: state.optionalDocs.hasSalarySlip,
            hasBureau: state.optionalDocs.hasBureau,
            hasItr: state.optionalDocs.hasItr,
            hasGst: state.optionalDocs.hasGst,
          })
          return { crossChecks }
        },
        log: (state) => {
          const flagged = state.crossChecks.filter((c) => c.status === 'flag').length
          const skipped = state.crossChecks.filter((c) => c.status === 'skipped').length
          return [
            {
              atMs: 0,
              stepId: 'sources-cross-checked',
              actor: 'code',
              tag: 'live',
              message: `Completed ${state.crossChecks.length} cross-source checks (${flagged} flagged, ${skipped} skipped — document not provided).`,
            },
          ]
        },
      },
      {
        id: 'document-integrity',
        label: 'Document integrity',
        kind: 'recorded',
        actor: 'code',
        durationMs: 380,
        run: () => ({}),
        log: (state) => {
          const findings = state.extractionRecord?.integrityFindings ?? []
          return [
            {
              atMs: 0,
              stepId: 'document-integrity',
              actor: 'code',
              tag: 'recorded',
              message:
                findings.length === 0
                  ? 'No PDF metadata or font anomalies recorded. Recorded from the original sample PDF.'
                  : `${findings.length} PDF integrity finding(s) surfaced (${findings.map((f) => f.label).join('; ')}). Recorded from the original sample PDF.`,
            },
          ]
        },
      },
      {
        id: 'flags-raised',
        label: 'Flags raised',
        kind: 'live',
        actor: 'code',
        durationMs: 420,
        run: (state) => {
          const record = state.extractionRecord
          const arithmetic = state.arithmetic
          const metrics = state.metrics
          const app = state.effectiveApplication
          if (!record || !arithmetic || !metrics || !app) {
            throw new Error('Missing inputs for flag rules.')
          }
          const flags = buildFlags({
            arithmetic,
            metrics,
            crossChecks: state.crossChecks,
            extractionRecord: record,
            application: app,
            hasBureau: state.optionalDocs.hasBureau,
          })
          return { flags }
        },
        log: (state) => [
          {
            atMs: 0,
            stepId: 'flags-raised',
            actor: 'code',
            tag: 'live',
            message:
              state.flags.length === 0
                ? 'Zero material flags raised across arithmetic, cross-checks, and PDF integrity.'
                : `Raised ${state.flags.length} flag(s): ${state.flags.map((f) => `[${f.severity}] ${f.title}`).join(' · ')}`,
          },
        ],
      },
      {
        id: 'summary-drafted',
        label: 'Summary drafted',
        kind: 'ai-concept',
        actor: 'ai',
        durationMs: 680,
        run: (state) => {
          const app = state.effectiveApplication
          const arithmetic = state.arithmetic
          const metrics = state.metrics
          if (!app || !arithmetic || !metrics) {
            throw new Error('Cannot draft summary before checks complete.')
          }
          const nextPreview = suggestNextAction(state.flags, metrics, app)
          const conceptSummary = buildConceptSummary({
            application: app,
            arithmetic,
            metrics,
            flags: state.flags,
            nextAction: nextPreview,
          })
          return { conceptSummary }
        },
        log: () => [
          {
            atMs: 0,
            stepId: 'summary-drafted',
            actor: 'ai',
            tag: 'ai-concept',
            message:
              'Drafted templated summary from verified figures. Concept: in the product a model drafts this from verified facts. Here a template does.',
          },
        ],
      },
      {
        id: 'next-action',
        label: 'Next action suggested',
        kind: 'live',
        actor: 'code',
        durationMs: 360,
        run: (state) => {
          const app = state.effectiveApplication
          const metrics = state.metrics
          if (!app || !metrics) throw new Error('Missing metrics for next-action rules.')
          const nextAction = suggestNextAction(state.flags, metrics, app)
          return { nextAction }
        },
        log: (state) => [
          {
            atMs: 0,
            stepId: 'next-action',
            actor: 'code',
            tag: 'live',
            message: `Suggested next action: ${state.nextAction?.text ?? 'Proceed to sanction checks'}`,
          },
        ],
      },
      {
        id: 'analyst-decision',
        label: 'Analyst decision',
        kind: 'human',
        actor: 'human',
        durationMs: 240,
        run: () => ({}),
        log: () => [
          {
            atMs: 0,
            stepId: 'analyst-decision',
            actor: 'human',
            message: 'Ready for analyst decision below (Approve / Refer / Reject — demo only).',
          },
        ],
      },
    ],
  }
}

export const underwritingScenario = createUnderwritingScenario()
