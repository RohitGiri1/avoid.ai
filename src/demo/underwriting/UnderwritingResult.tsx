import { memo, useCallback, useEffect, useId, useMemo, useState } from 'react'
import { underwritingPolicy, underwritingPolicyDisclosure } from '@/data/demo'
import type { AuditEntry, EngineStatus, StepExecutionStatus } from '@/demo/types'
import { formatInrDisplay } from '@/demo/underwriting/checks'
import type {
  ArithmeticCheckResult,
  CategorizedTransaction,
  UnderwritingFlag,
  UnderwritingInput,
  UnderwritingState,
} from '@/demo/underwriting/types'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export interface UnderwritingResultProps {
  status: EngineStatus
  state: UnderwritingState | null
  input: UnderwritingInput | null
  stepStatuses: readonly StepExecutionStatus[]
  rerunLive: (
    overrides: Partial<UnderwritingInput> | ((prev: UnderwritingInput) => UnderwritingInput),
  ) => Promise<void>
  appendLog: (entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }) => void
}

function PolicyDisclosure() {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  const rows: readonly [string, string][] = [
    ['Income variance tolerance', `±${underwritingPolicy.incomeTolerancePct}%`],
    ['Obligations variance tolerance', `±${underwritingPolicy.obligationTolerancePct}%`],
    ['FOIR ceiling (total debt / income)', `${underwritingPolicy.foirLimitPct}%`],
    ['Assumed reducing interest rate', `${underwritingPolicy.assumedAnnualRatePct}% p.a.`],
    ['Mechanical round-credit threshold', `${underwritingPolicy.roundingPatternThresholdPct}%`],
    ['Cash deposit share threshold', `${underwritingPolicy.cashShareThresholdPct}%`],
    [
      'GST turnover reconciliation tolerance',
      `±${underwritingPolicy.turnoverReconciliationTolerancePct}%`,
    ],
    ['Thin bureau history cutoff', `<= ${underwritingPolicy.thinBureauHistoryMonths} months`],
    ['Income variability cutoff (CV)', `> ${underwritingPolicy.minIncomeVariabilityCvPct}%`],
  ]

  return (
    <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((prev) => !prev)}
          className="mono-label inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-stage-ink/30 px-3 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
        >
          <span>{open ? '▾' : '▸'}</span>
          <span>{underwritingPolicyDisclosure.buttonLabel}</span>
        </button>

        <span className="mono-label rounded-full border border-caution/60 px-2.5 py-0.5 text-[0.625rem] text-caution">
          {underwritingPolicyDisclosure.badgeLabel}
        </span>
      </div>

      {open ? (
        <div id={panelId} className="mt-3 border-t border-stage-ink/15 pt-3">
          <p className="text-xs leading-relaxed text-stage-ink/80">
            {underwritingPolicyDisclosure.note}
          </p>
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-2 rounded-xl border border-stage-ink/10 bg-stage px-3 py-2"
              >
                <dt className="text-xs text-stage-ink/80">{label}</dt>
                <dd className="flex shrink-0 items-center gap-1.5 font-mono text-xs text-stage-ink">
                  <span>{value}</span>
                  <span className="mono-label rounded-full border border-caution/50 px-1.5 py-0.5 text-[0.5625rem] text-caution">
                    {underwritingPolicyDisclosure.badgeLabel}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  )
}

function FlagCard({ flag }: { flag: UnderwritingFlag }) {
  const styleMap = {
    high: {
      border: 'border-risk/70 bg-risk/10',
      badge: 'border-risk text-risk',
      icon: '!',
      label: 'High risk',
    },
    medium: {
      border: 'border-caution/70 bg-caution/10',
      badge: 'border-caution text-caution',
      icon: '▲',
      label: 'Medium caution',
    },
    low: {
      border: 'border-stage-ink/30 bg-stage',
      badge: 'border-stage-ink/40 text-stage-ink/85',
      icon: 'i',
      label: 'Low note',
    },
  } as const
  const s = styleMap[flag.severity]

  return (
    <article className={`rounded-2xl border p-4 ${s.border}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-stage-ink">{flag.title}</h4>
        <span
          className={`mono-label inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.625rem] ${s.badge}`}
        >
          <span aria-hidden="true">{s.icon}</span>
          <span>{s.label}</span>
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-stage-ink/90">{flag.reason}</p>
      <p className="mt-2 text-xs text-stage-ink/75">
        <strong className="text-stage-ink">Why it matters:</strong> {flag.whyItMatters}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {flag.evidence.map((item) => (
          <span
            key={item}
            className="rounded-full border border-stage-ink/20 bg-stage px-2.5 py-0.5 font-mono text-[0.625rem] text-stage-ink/85"
          >
            {item}
          </span>
        ))}
      </div>
    </article>
  )
}

function EditableNumberCell({
  label,
  value,
  onCommit,
}: {
  label: string
  value: number
  onCommit: (nextValue: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const displayValue = draft ?? String(value)

  const tryCommit = () => {
    const trimmed = displayValue.trim()
    if (!trimmed) {
      setInvalid(true)
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100_000_000) {
      setInvalid(true)
      return
    }
    const rounded = Math.round(parsed)
    setInvalid(false)
    setDraft(null)
    if (rounded !== value) {
      onCommit(rounded)
    }
  }

  return (
    <div className="inline-flex flex-col">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100000000}
        step={100}
        aria-label={label}
        aria-invalid={invalid}
        value={displayValue}
        onChange={(event) => {
          setDraft(event.target.value)
          setInvalid(false)
        }}
        onBlur={tryCommit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            tryCommit()
          }
        }}
        className={`min-h-9 w-24 rounded-lg border bg-stage px-2 py-1 font-mono text-xs text-stage-ink ${
          invalid ? 'border-risk' : 'border-stage-ink/35'
        }`}
      />
      {invalid ? (
        <span className="mt-0.5 font-mono text-[0.625rem] text-risk">0 – 10Cr</span>
      ) : null}
    </div>
  )
}

function ConceptSummaryCard({
  fullSummary,
  status,
  prefersReducedMotion,
}: {
  fullSummary: string
  status: EngineStatus
  prefersReducedMotion: boolean
}) {
  const [typedProgress, setTypedProgress] = useState(0)
  const needsTyping = Boolean(fullSummary) && !prefersReducedMotion && status !== 'complete'

  useEffect(() => {
    if (!needsTyping) return
    let pos = 0
    const timer = window.setInterval(() => {
      pos += 18
      if (pos >= fullSummary.length) {
        setTypedProgress(fullSummary.length)
        window.clearInterval(timer)
      } else {
        setTypedProgress(pos)
      }
    }, 35)
    return () => window.clearInterval(timer)
  }, [fullSummary.length, needsTyping])

  const displayedSummary = !needsTyping ? fullSummary : fullSummary.slice(0, typedProgress)

  return (
    <section
      aria-label="Concept summary"
      className="rounded-2xl border border-caution/40 bg-[#121620] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="mono-label text-xs text-stage-ink">Underwriting summary</h3>
        <span className="mono-label rounded-full border border-caution/70 px-2 py-0.5 text-[0.625rem] text-caution">
          AI (concept)
        </span>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-stage-ink/90">{displayedSummary}</p>
      <p className="mt-3 border-t border-stage-ink/15 pt-2 font-mono text-[0.6875rem] text-caution">
        Concept: in the product a model drafts this from verified facts. Here a template does.
      </p>
    </section>
  )
}

const StatementLedgerRow = memo(function StatementLedgerRow({
  row,
  rowStatus,
  editMode,
  onRowEdit,
}: {
  row: CategorizedTransaction
  rowStatus?: { ok: boolean; expectedBalance: number; foundBalance: number }
  editMode: boolean
  onRowEdit: (
    row: CategorizedTransaction,
    field: 'debit' | 'credit' | 'balance',
    newVal: number,
  ) => void
}) {
  const isOk = rowStatus ? rowStatus.ok : true
  return (
    <tr data-row-number={row.rowNumber} className={!isOk ? 'bg-risk/10' : undefined}>
      <td className="px-3 py-2 text-stage-ink/70">{row.rowNumber}</td>
      <td className="whitespace-nowrap px-3 py-2 text-stage-ink/85">{row.date}</td>
      <td className="px-3 py-2 text-stage-ink">
        <div>{row.narration}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.625rem] text-stage-ink/70">
          <span>{row.category}</span>
          {row.isUndeclaredObligation ? (
            <span className="rounded-full border border-caution/70 px-1.5 text-caution">
              undeclared EMI
            </span>
          ) : null}
        </div>
      </td>
      <td className="px-3 py-2 text-right text-stage-ink/90">
        {editMode ? (
          <EditableNumberCell
            label={`Edit Row ${row.rowNumber} debit`}
            value={row.debit}
            onCommit={(nextVal) => onRowEdit(row, 'debit', nextVal)}
          />
        ) : row.debit > 0 ? (
          formatInrDisplay(row.debit)
        ) : (
          '—'
        )}
      </td>
      <td className="px-3 py-2 text-right text-stage-ink/90">
        {editMode ? (
          <EditableNumberCell
            label={`Edit Row ${row.rowNumber} credit`}
            value={row.credit}
            onCommit={(nextVal) => onRowEdit(row, 'credit', nextVal)}
          />
        ) : row.credit > 0 ? (
          formatInrDisplay(row.credit)
        ) : (
          '—'
        )}
      </td>
      <td className="px-3 py-2 text-right font-medium text-stage-ink">
        {editMode ? (
          <EditableNumberCell
            label={`Edit Row ${row.rowNumber} balance`}
            value={row.balance}
            onCommit={(nextVal) => onRowEdit(row, 'balance', nextVal)}
          />
        ) : (
          formatInrDisplay(row.balance)
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        {rowStatus === undefined ? (
          <span className="text-stage-ink/60">Pending</span>
        ) : isOk ? (
          <span className="inline-flex items-center gap-1 text-verified">
            <span aria-hidden="true">✓</span>
            <span>OK</span>
          </span>
        ) : (
          <span className="inline-flex flex-col text-risk">
            <span>! Mismatch</span>
            <span className="text-[0.625rem]">
              Exp {formatInrDisplay(rowStatus.expectedBalance)} vs Found{' '}
              {formatInrDisplay(rowStatus.foundBalance)}
            </span>
          </span>
        )}
      </td>
    </tr>
  )
})

const StatementLedgerSection = memo(function StatementLedgerSection({
  totalCount,
  rows,
  openingBalance,
  arithmetic,
  rowStatusMap,
  editMode,
  onRowEdit,
}: {
  totalCount: number
  rows: readonly CategorizedTransaction[]
  openingBalance: number
  arithmetic: ArithmeticCheckResult | null
  rowStatusMap: ReadonlyMap<number, { ok: boolean; expectedBalance: number; foundBalance: number }>
  editMode: boolean
  onRowEdit: (
    row: CategorizedTransaction,
    field: 'debit' | 'credit' | 'balance',
    newVal: number,
  ) => void
}) {
  return (
    <section
      aria-label="Statement arithmetic verification"
      className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="mono-label text-xs text-stage-ink">
            Statement verification ({totalCount} rows)
          </h3>
          {arithmetic?.firstFailingRow ? (
            <p className="mt-1 font-mono text-xs text-risk">
              ! Break at Row {arithmetic.firstFailingRow.rowNumber} (
              {arithmetic.firstFailingRow.date}): expected{' '}
              {formatInrDisplay(arithmetic.firstFailingRow.expectedBalance)}, found{' '}
              {formatInrDisplay(arithmetic.firstFailingRow.foundBalance)}
            </p>
          ) : arithmetic ? (
            <p className="mt-1 font-mono text-xs text-verified">
              ✓ Opening {formatInrDisplay(openingBalance)} + Credits{' '}
              {formatInrDisplay(arithmetic.computedTotalCredits)} − Debits{' '}
              {formatInrDisplay(arithmetic.computedTotalDebits)} = Closing{' '}
              {formatInrDisplay(arithmetic.computedClosing)}
            </p>
          ) : null}
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Statement transaction ledger"
        className="mt-3 max-h-80 overflow-auto rounded-xl border border-stage-ink/15 bg-stage focus-visible:outline-2 focus-visible:outline-stage-ink"
      >
        <table className="w-full min-w-[680px] border-collapse text-left font-mono text-xs">
          <thead className="sticky top-0 z-10 bg-[#161b26] text-[0.6875rem] text-stage-ink/80">
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Narration &amp; Tag</th>
              <th className="px-3 py-2 text-right">Debit</th>
              <th className="px-3 py-2 text-right">Credit</th>
              <th className="px-3 py-2 text-right">Balance</th>
              <th className="px-3 py-2">Check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stage-ink/10">
            {rows.map((row) => (
              <StatementLedgerRow
                key={row.rowNumber}
                row={row}
                rowStatus={rowStatusMap.get(row.rowNumber)}
                editMode={editMode}
                onRowEdit={onRowEdit}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
})

export function UnderwritingResult({
  status,
  state,
  input,
  stepStatuses,
  rerunLive,
  appendLog,
}: UnderwritingResultProps) {
  const prefersReducedMotion = useReducedMotion()
  const [editMode, setEditMode] = useState(false)
  const [decisionRecord, setDecisionRecord] = useState<{
    packId: string
    choice: 'Approve' | 'Refer' | 'Reject' | null
    note: string
  } | null>(null)
  const [appIncomeDraft, setAppIncomeDraft] = useState<string | null>(null)
  const [appObligDraft, setAppObligDraft] = useState<string | null>(null)
  const [appDraftError, setAppDraftError] = useState<string | null>(null)

  // Stream first 12 rows cleanly during Step 2; reveal all rows cleanly from Step 3 onward
  const [streamCount, setStreamCount] = useState(1)

  const editSwitchId = useId()
  const decisionNoteId = useId()
  const appIncomeInputId = useId()
  const appObligInputId = useId()

  const activePackId = state?.packId ?? ''
  const effectiveDecisionChoice =
    decisionRecord?.packId === activePackId ? decisionRecord.choice : null
  const effectiveDecisionNote = decisionRecord?.packId === activePackId ? decisionRecord.note : ''

  const effectiveApp = state?.effectiveApplication ?? state?.extractionRecord?.application ?? null
  const incomeInputValue =
    appIncomeDraft ?? (effectiveApp ? String(effectiveApp.declaredMonthlyIncome) : '')
  const obligInputValue =
    appObligDraft ?? (effectiveApp ? String(effectiveApp.declaredMonthlyObligations) : '')

  // Stream first 12 rows smoothly during Steps 2-3; show full ledger immediately on complete/reducedMotion
  const docsReadDone = stepStatuses[1] === 'done'
  const totalTxCount = state?.effectiveTransactions.length ?? 0
  const needsStreaming =
    docsReadDone &&
    totalTxCount > 0 &&
    !prefersReducedMotion &&
    status !== 'complete' &&
    stepStatuses[2] !== 'done'

  useEffect(() => {
    if (!needsStreaming) return
    let count = 1
    const timer = window.setInterval(() => {
      count += 3
      if (count >= 12) {
        setStreamCount(totalTxCount)
        window.clearInterval(timer)
      } else {
        setStreamCount(count)
      }
    }, 90)
    return () => window.clearInterval(timer)
  }, [needsStreaming, totalTxCount])

  const visibleRowLimit = !docsReadDone
    ? 0
    : needsStreaming
      ? Math.min(streamCount, 12, totalTxCount)
      : totalTxCount

  const handleRowEdit = useCallback(
    (row: CategorizedTransaction, field: 'debit' | 'credit' | 'balance', newVal: number) => {
      const oldVal = row[field]
      const editMsg = `Edited by visitor: Row ${row.rowNumber} ${field} ${formatInrDisplay(oldVal)} -> ${formatInrDisplay(newVal)}`
      void rerunLive((prev) => ({
        ...prev,
        txOverrides: {
          ...prev.txOverrides,
          [row.rowNumber]: {
            ...prev.txOverrides[row.rowNumber],
            [field]: newVal,
          },
        },
        pendingEditAuditMessage: editMsg,
        editHistory: [...prev.editHistory, editMsg],
      }))
    },
    [rerunLive],
  )

  const rowStatusMap = useMemo(
    () => new Map((state?.arithmetic?.rowStatuses ?? []).map((rs) => [rs.rowNumber, rs])),
    [state?.arithmetic?.rowStatuses],
  )

  if (!state || status === 'idle' || status === 'ready' || !input) {
    return (
      <div className="space-y-4">
        <PolicyDisclosure />
      </div>
    )
  }

  const record = state.extractionRecord
  const metrics = state.metrics
  const arithmetic = state.arithmetic
  const flags = state.flags
  const isEdited = state.editCount > 0

  const handleApplyApplicationEdits = (event: React.FormEvent) => {
    event.preventDefault()
    if (!effectiveApp) return
    const nextInc = Number(incomeInputValue.trim())
    const nextOb = Number(obligInputValue.trim())
    if (
      !Number.isFinite(nextInc) ||
      nextInc <= 0 ||
      nextInc > 100_000_000 ||
      !Number.isFinite(nextOb) ||
      nextOb < 0 ||
      nextOb > 100_000_000
    ) {
      setAppDraftError('Income must be > 0 and obligations >= 0 (max ₹10 Crore).')
      return
    }
    setAppDraftError(null)
    const incRounded = Math.round(nextInc)
    const obRounded = Math.round(nextOb)
    const changes: string[] = []
    if (incRounded !== effectiveApp.declaredMonthlyIncome) {
      changes.push(
        `Declared income ${formatInrDisplay(effectiveApp.declaredMonthlyIncome)} -> ${formatInrDisplay(incRounded)}`,
      )
    }
    if (obRounded !== effectiveApp.declaredMonthlyObligations) {
      changes.push(
        `Declared obligations ${formatInrDisplay(effectiveApp.declaredMonthlyObligations)} -> ${formatInrDisplay(obRounded)}`,
      )
    }
    setAppIncomeDraft(null)
    setAppObligDraft(null)
    if (changes.length === 0) return

    const editMsg = `Edited by visitor: ${changes.join(', ')}`
    void rerunLive((prev) => ({
      ...prev,
      applicationOverrides: {
        declaredMonthlyIncome: incRounded,
        declaredMonthlyObligations: obRounded,
      },
      pendingEditAuditMessage: editMsg,
      editHistory: [...prev.editHistory, editMsg],
    }))
  }

  const handleResetEdits = () => {
    setAppIncomeDraft(null)
    setAppObligDraft(null)
    setAppDraftError(null)
    void rerunLive((prev) => ({
      ...prev,
      txOverrides: {},
      applicationOverrides: {},
      pendingEditAuditMessage: 'Edited by visitor: Reset to original sample pack values',
      editHistory: [],
    }))
  }

  const maxIncomeBar =
    metrics && effectiveApp
      ? Math.max(effectiveApp.declaredMonthlyIncome, metrics.verifiedMonthlyIncome, 1)
      : 1

  const displayedRows = state.effectiveTransactions.slice(0, visibleRowLimit)

  return (
    <div className="space-y-4">
      <PolicyDisclosure />

      {/* Applicant Header + Edit Mode Toggle */}
      <div className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mono-label text-[0.625rem] text-stage-ink/75">{state.packTitle}</p>
            <h2 className="mt-1 text-lg font-semibold text-stage-ink">
              {effectiveApp?.applicantName ?? state.persona}
            </h2>
            <p className="mt-0.5 text-xs text-stage-ink/80">
              {effectiveApp
                ? `${effectiveApp.employerOrBusiness} · Requested ${formatInrDisplay(effectiveApp.requestedAmount)} (${effectiveApp.tenureMonths} months)`
                : state.persona}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEdited ? (
              <>
                <span className="mono-label rounded-full border border-caution bg-caution/15 px-3 py-1 text-[0.625rem] text-caution">
                  Edited by you (demo)
                </span>
                <button
                  type="button"
                  onClick={handleResetEdits}
                  className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink/35 px-3 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
                >
                  Reset to original
                </button>
              </>
            ) : null}

            <button
              type="button"
              role="switch"
              aria-checked={editMode}
              aria-labelledby={editSwitchId}
              onClick={() => setEditMode((prev) => !prev)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-stage-ink/30 bg-stage px-3 py-1 hover:border-stage-ink"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 items-center rounded-full border ${
                  editMode ? 'border-caution bg-caution' : 'border-stage-ink/40'
                }`}
              >
                <span
                  className={`block h-2.5 w-2.5 rounded-full transition-transform ${
                    editMode ? 'translate-x-3.5 bg-stage' : 'translate-x-0.5 bg-stage-ink'
                  }`}
                />
              </span>
              <span id={editSwitchId} className="mono-label text-[0.6875rem] text-stage-ink">
                Edit values
              </span>
            </button>
          </div>
        </div>

        {/* Editable Declared Application Values (when Edit Mode is ON) */}
        {editMode && effectiveApp ? (
          <form
            onSubmit={handleApplyApplicationEdits}
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-stage-ink/15 pt-4"
          >
            <div>
              <label
                htmlFor={appIncomeInputId}
                className="mono-label block text-[0.625rem] text-stage-ink/80"
              >
                Declared monthly income (INR)
              </label>
              <input
                id={appIncomeInputId}
                type="number"
                inputMode="numeric"
                min={1}
                max={100000000}
                value={incomeInputValue}
                onChange={(e) => setAppIncomeDraft(e.target.value)}
                className="mt-1 min-h-9 w-40 rounded-lg border border-stage-ink/35 bg-stage px-2.5 py-1 font-mono text-xs text-stage-ink"
              />
            </div>

            <div>
              <label
                htmlFor={appObligInputId}
                className="mono-label block text-[0.625rem] text-stage-ink/80"
              >
                Declared monthly obligations (INR)
              </label>
              <input
                id={appObligInputId}
                type="number"
                inputMode="numeric"
                min={0}
                max={100000000}
                value={obligInputValue}
                onChange={(e) => setAppObligDraft(e.target.value)}
                className="mt-1 min-h-9 w-40 rounded-lg border border-stage-ink/35 bg-stage px-2.5 py-1 font-mono text-xs text-stage-ink"
              />
            </div>

            <button
              type="submit"
              className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink bg-stage-ink px-4 py-1 text-[0.6875rem] text-stage hover:opacity-90"
            >
              Apply application edits
            </button>

            {appDraftError ? (
              <p role="alert" className="w-full font-mono text-xs text-risk">
                {appDraftError}
              </p>
            ) : null}
          </form>
        ) : null}
      </div>

      {/* Income, Obligations & FOIR Gauge */}
      {metrics && effectiveApp ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section
            aria-label="Income and obligations comparison"
            className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
          >
            <h3 className="mono-label text-xs text-stage-ink">Income &amp; obligations</h3>

            <div className="mt-3 space-y-3 text-xs">
              <div>
                <div className="flex justify-between gap-2 text-stage-ink/85">
                  <span>Declared monthly income</span>
                  <span className="font-mono font-medium text-stage-ink">
                    {formatInrDisplay(effectiveApp.declaredMonthlyIncome)}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stage">
                  <div
                    className="h-full rounded-full bg-stage-ink/60"
                    style={{
                      width: `${Math.min(100, Math.round((effectiveApp.declaredMonthlyIncome / maxIncomeBar) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between gap-2 text-stage-ink/85">
                  <span>Verified monthly income ({metrics.incomeSourceLabel})</span>
                  <span className="font-mono font-medium text-stage-ink">
                    {formatInrDisplay(metrics.verifiedMonthlyIncome)}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stage">
                  <div
                    className="h-full rounded-full bg-verified"
                    style={{
                      width: `${Math.min(100, Math.round((metrics.verifiedMonthlyIncome / maxIncomeBar) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-stage-ink/15 pt-3">
                <div>
                  <span className="block text-[0.6875rem] text-stage-ink/75">
                    Declared obligations
                  </span>
                  <span className="font-mono text-sm font-medium text-stage-ink">
                    {formatInrDisplay(effectiveApp.declaredMonthlyObligations)}/mo
                  </span>
                </div>
                <div>
                  <span className="block text-[0.6875rem] text-stage-ink/75">
                    Observed recurring EMIs
                  </span>
                  <span
                    className={`font-mono text-sm font-medium ${
                      metrics.undeclaredObligationsCount > 0 ? 'text-caution' : 'text-stage-ink'
                    }`}
                  >
                    {formatInrDisplay(metrics.observedMonthlyObligations)}/mo
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section
            aria-label="FOIR gauge and liquidity metrics"
            className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="mono-label text-xs text-stage-ink">FOIR &amp; cash buffer</h3>
              <span className="mono-label rounded-full border border-caution/60 px-2 py-0.5 text-[0.5625rem] text-caution">
                illustrative policy limit {metrics.foirLimitPct}%
              </span>
            </div>

            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-stage-ink/80">
                  Total debt service ratio (Proposed EMI {formatInrDisplay(metrics.proposedEmi)})
                </span>
                <span
                  className={`font-mono text-lg font-semibold ${
                    metrics.foirPct > metrics.foirLimitPct ? 'text-risk' : 'text-verified'
                  }`}
                >
                  {metrics.foirPct}%{' '}
                  <span className="text-xs font-normal">
                    {metrics.foirPct > metrics.foirLimitPct
                      ? '(! Above limit)'
                      : '(✓ Within limit)'}
                  </span>
                </span>
              </div>

              {/* Accessible progress gauge with 50% policy marker */}
              <div
                role="progressbar"
                aria-label="Fixed Obligation to Income Ratio"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round(metrics.foirPct))}
                aria-valuetext={`${metrics.foirPct}% against ${metrics.foirLimitPct}% illustrative policy limit`}
                className="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-stage"
              >
                <div
                  className={`h-full transition-all ${
                    metrics.foirPct > metrics.foirLimitPct ? 'bg-risk' : 'bg-verified'
                  }`}
                  style={{ width: `${Math.min(100, metrics.foirPct)}%` }}
                />
                <div
                  aria-hidden="true"
                  title={`${metrics.foirLimitPct}% limit`}
                  style={{ left: `${metrics.foirLimitPct}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-caution"
                />
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-stage-ink/15 pt-3 text-xs">
                <div>
                  <dt className="text-[0.6875rem] text-stage-ink/75">Min month-end</dt>
                  <dd className="font-mono font-medium text-stage-ink">
                    {formatInrDisplay(metrics.minimumMonthEndBalance)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] text-stage-ink/75">Bounces</dt>
                  <dd
                    className={`font-mono font-medium ${
                      metrics.bounceCount > 0 ? 'text-risk' : 'text-stage-ink'
                    }`}
                  >
                    {metrics.bounceCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.6875rem] text-stage-ink/75">Cash share</dt>
                  <dd className="font-mono font-medium text-stage-ink">
                    {metrics.cashDepositSharePct}%
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      ) : null}

      {/* Flags Panel */}
      {stepStatuses[6] === 'done' || flags.length > 0 ? (
        <section
          aria-label="Underwriting flags"
          className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="mono-label text-xs text-stage-ink">Flags raised</h3>
            <span className="font-mono text-xs text-stage-ink/75">{flags.length} item(s)</span>
          </div>

          {flags.length === 0 ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-verified/60 bg-verified/10 p-3 text-xs text-stage-ink">
              <span aria-hidden="true" className="font-bold text-verified">
                ✓
              </span>
              <span>No material flags — arithmetic, obligations, and cross-checks align.</span>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {flags.map((flag) => (
                <FlagCard key={flag.id} flag={flag} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* Summary & Suggested Next Action Cards */}
      {state.conceptSummary || state.nextAction ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {state.conceptSummary ? (
            <ConceptSummaryCard
              fullSummary={state.conceptSummary}
              status={status}
              prefersReducedMotion={prefersReducedMotion}
            />
          ) : null}

          {state.nextAction ? (
            <section
              aria-label="Suggested next action"
              className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="mono-label text-xs text-stage-ink">{state.nextAction.label}</h3>
                <span
                  className={`mono-label rounded-full border px-2.5 py-0.5 text-[0.625rem] ${
                    state.nextAction.basis === 'proceed'
                      ? 'border-verified text-verified'
                      : state.nextAction.basis === 'tampering' ||
                          state.nextAction.basis === 'coherence'
                        ? 'border-risk text-risk'
                        : 'border-caution text-caution'
                  }`}
                >
                  {state.nextAction.basis === 'proceed'
                    ? '✓ Clear'
                    : state.nextAction.basis === 'tampering' ||
                        state.nextAction.basis === 'coherence'
                      ? '! Hold / Escalate'
                      : '▲ Action needed'}
                </span>
              </div>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-stage-ink">
                {state.nextAction.text}
              </p>
              {state.nextAction.counterOfferAmount ? (
                <p className="mt-2 font-mono text-xs text-caution">
                  Counter-offer principal: {formatInrDisplay(state.nextAction.counterOfferAmount)}{' '}
                  (to keep FOIR &lt;= {metrics?.foirLimitPct ?? 50}% illustrative limit)
                </p>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Cross-Source Checks & Recorded Integrity Metadata */}
      {state.crossChecks.length > 0 || record ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {state.crossChecks.length > 0 ? (
            <section
              aria-label="Cross-source comparisons"
              className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
            >
              <h3 className="mono-label text-xs text-stage-ink">Cross-source checks</h3>
              <ul className="mt-3 space-y-2 text-xs">
                {state.crossChecks.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-stage-ink/10 bg-stage p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-stage-ink">{item.label}</span>
                      <span
                        className={`mono-label inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.625rem] ${
                          item.status === 'pass'
                            ? 'border-verified/60 text-verified'
                            : item.status === 'flag'
                              ? 'border-risk/70 text-risk'
                              : 'border-stage-ink/30 text-stage-ink/75'
                        }`}
                      >
                        <span aria-hidden="true">
                          {item.status === 'pass' ? '✓' : item.status === 'flag' ? '!' : '—'}
                        </span>
                        <span>
                          {item.status === 'pass'
                            ? 'Pass'
                            : item.status === 'flag'
                              ? 'Flagged'
                              : 'Skipped'}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-stage-ink/80">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {record ? (
            <section
              aria-label="Document integrity panel"
              className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="mono-label text-xs text-stage-ink">Document integrity</h3>
                <span className="mono-label rounded-full border border-stage-ink/25 px-2 py-0.5 text-[0.625rem] text-stage-ink/85">
                  Pre-recorded
                </span>
              </div>
              <dl className="mt-3 space-y-1.5 font-mono text-[0.6875rem] text-stage-ink/85">
                <div className="flex justify-between gap-2">
                  <dt className="text-stage-ink/65">Producer:</dt>
                  <dd className="text-right text-stage-ink">{record.pdfMetadata.producer}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-stage-ink/65">Created:</dt>
                  <dd className="text-right">{record.pdfMetadata.creationDate}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-stage-ink/65">Modified:</dt>
                  <dd className="text-right">{record.pdfMetadata.modificationDate}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-stage-ink/65">Fonts embedded:</dt>
                  <dd className="text-right">{record.pdfMetadata.fontsUsed.join(', ')}</dd>
                </div>
              </dl>

              {record.integrityFindings.length === 0 ? (
                <p className="mt-3 rounded-xl border border-verified/50 bg-verified/10 p-2.5 text-xs text-stage-ink">
                  ✓ No metadata or font tampering signals in the original sample PDF.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5 text-xs">
                  {record.integrityFindings.map((finding) => (
                    <li
                      key={finding.id}
                      className="rounded-xl border border-risk/60 bg-risk/10 p-2.5 text-stage-ink"
                    >
                      <strong className="text-risk">! {finding.label}:</strong> {finding.detail}
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-3 border-t border-stage-ink/15 pt-2 font-mono text-[0.6875rem] text-stage-ink/75">
                Document metadata was recorded from the original sample PDF.
              </p>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Statement Ledger Table (with Verification & Inline Edit Mode) */}
      {state.effectiveTransactions.length > 0 ? (
        <StatementLedgerSection
          totalCount={state.effectiveTransactions.length}
          rows={displayedRows}
          openingBalance={record?.statementSummary.openingBalance ?? 0}
          arithmetic={arithmetic}
          rowStatusMap={rowStatusMap}
          editMode={editMode}
          onRowEdit={handleRowEdit}
        />
      ) : null}

      {/* Analyst Decision Panel */}
      {status === 'complete' ? (
        <section
          aria-label="Analyst decision panel"
          className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="mono-label text-xs text-stage-ink">Analyst decision (demo only)</h3>
            <span className="mono-label rounded-full border border-stage-ink/30 px-2.5 py-0.5 text-[0.625rem] text-stage-ink/85">
              Human
            </span>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor={decisionNoteId}
                className="mono-label block text-[0.625rem] text-stage-ink/75"
              >
                Optional analyst note (kept in memory only)
              </label>
              <input
                id={decisionNoteId}
                type="text"
                value={effectiveDecisionNote}
                onChange={(e) =>
                  setDecisionRecord({
                    packId: activePackId,
                    choice: effectiveDecisionChoice,
                    note: e.target.value,
                  })
                }
                placeholder="Reason for approve / refer / reject..."
                className="mt-1 min-h-9 w-full rounded-xl border border-stage-ink/25 bg-stage px-3 py-1.5 text-xs text-stage-ink placeholder:text-stage-ink/50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['Approve', 'Refer', 'Reject'] as const).map((choice) => {
                const selected = effectiveDecisionChoice === choice
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setDecisionRecord({
                        packId: activePackId,
                        choice,
                        note: effectiveDecisionNote,
                      })
                      const noteSuffix = effectiveDecisionNote.trim()
                        ? ` — Note: ${effectiveDecisionNote.trim()}`
                        : ''
                      appendLog({
                        stepId: 'analyst-decision',
                        actor: 'human',
                        message: `Decision recorded (demo only): ${choice}${noteSuffix}`,
                      })
                    }}
                    className={`mono-label min-h-9 cursor-pointer rounded-full border px-4 py-1.5 text-[0.6875rem] transition-colors ${
                      selected
                        ? 'border-stage-ink bg-stage-ink text-stage'
                        : 'border-stage-ink/35 bg-stage text-stage-ink hover:border-stage-ink'
                    }`}
                  >
                    {choice}
                  </button>
                )
              })}

              {effectiveDecisionChoice ? (
                <span className="font-mono text-xs text-verified">
                  ✓ Recorded: {effectiveDecisionChoice} (demo only)
                </span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
