import { underwritingPolicy, type UnderwritingPolicyConfig } from '@/data/demo'
import { verifyRunningBalance, type StatementRow } from '@/data/sampleStatement'
import { computeSha256 } from '@/demo/recognition'
import type { Pack } from '@/demo/types'
import type {
  ApplicationExtract,
  ArithmeticCheckResult,
  BureauExtract,
  CashflowMetrics,
  CategorizedTransaction,
  CrossCheckItem,
  ExtractionRecord,
  ExtractionTransactionRow,
  GstExtract,
  ItrExtract,
  NextActionSuggestion,
  SalarySlipExtract,
  TransactionCategory,
  UnderwritingFlag,
  UnderwritingInput,
} from '@/demo/underwriting/types'

export function formatInrDisplay(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

export function applyTransactionOverrides(
  rows: readonly ExtractionTransactionRow[],
  overrides: UnderwritingInput['txOverrides'],
): ExtractionTransactionRow[] {
  return rows.map((row) => {
    const patch = overrides[row.rowNumber]
    if (!patch) return row
    return {
      ...row,
      debit: patch.debit ?? row.debit,
      credit: patch.credit ?? row.credit,
      balance: patch.balance ?? row.balance,
    }
  })
}

export function applyApplicationOverrides(
  app: ApplicationExtract,
  overrides: UnderwritingInput['applicationOverrides'],
): ApplicationExtract {
  return {
    ...app,
    declaredMonthlyIncome: overrides.declaredMonthlyIncome ?? app.declaredMonthlyIncome,
    declaredMonthlyObligations:
      overrides.declaredMonthlyObligations ?? app.declaredMonthlyObligations,
  }
}

export function verifyStatementArithmetic(
  rows: readonly ExtractionTransactionRow[],
  openingBalance: number,
  statedClosing: number,
  statedTotalCredits: number,
  statedTotalDebits: number,
): ArithmeticCheckResult {
  if (rows.length === 0) {
    return {
      passed: false,
      summaryCheckPassed: false,
      computedClosing: openingBalance,
      statedClosing,
      computedTotalCredits: 0,
      statedTotalCredits,
      computedTotalDebits: 0,
      statedTotalDebits,
      rowStatuses: [],
    }
  }

  // Reuse shared verifyRunningBalance for rows i = 1..n-1 and check Row 1 against openingBalance
  const statementRows: StatementRow[] = rows.map((r) => ({
    id: `row-${r.rowNumber}`,
    rowNumber: r.rowNumber,
    date: r.date,
    narration: r.narration,
    debit: r.debit,
    credit: r.credit,
    balance: r.balance,
  }))

  // Check first row against opening balance, and inspect every row sequentially against previous row's printed balance
  const rowStatuses: {
    rowNumber: number
    ok: boolean
    expectedBalance: number
    foundBalance: number
  }[] = []

  let firstFailingRow: ArithmeticCheckResult['firstFailingRow']

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]
    const prevBalance = i === 0 ? openingBalance : rows[i - 1].balance
    const expectedBalance = prevBalance - row.debit + row.credit
    const ok = expectedBalance === row.balance
    rowStatuses.push({
      rowNumber: row.rowNumber,
      ok,
      expectedBalance,
      foundBalance: row.balance,
    })
    if (!ok && !firstFailingRow) {
      firstFailingRow = {
        rowNumber: row.rowNumber,
        date: row.date,
        narration: row.narration,
        expectedBalance,
        foundBalance: row.balance,
        difference: row.balance - expectedBalance,
      }
    }
  }

  // Also invoke shared helper on rows for canonical mismatch alignment when i >= 1 fails
  const sharedMismatch = verifyRunningBalance(statementRows)
  if (!firstFailingRow && sharedMismatch) {
    firstFailingRow = {
      rowNumber: sharedMismatch.row.rowNumber,
      date: sharedMismatch.row.date,
      narration: sharedMismatch.row.narration,
      expectedBalance: sharedMismatch.expectedBalance,
      foundBalance: sharedMismatch.foundBalance,
      difference: sharedMismatch.difference,
    }
  }

  const computedTotalCredits = rows.reduce((sum, r) => sum + r.credit, 0)
  const computedTotalDebits = rows.reduce((sum, r) => sum + r.debit, 0)
  const lastRowBalance = rows[rows.length - 1].balance
  const computedClosing = openingBalance + computedTotalCredits - computedTotalDebits
  const summaryCheckPassed =
    computedClosing === statedClosing &&
    lastRowBalance === statedClosing &&
    computedTotalCredits === statedTotalCredits &&
    computedTotalDebits === statedTotalDebits

  return {
    passed: !firstFailingRow && summaryCheckPassed,
    firstFailingRow,
    summaryCheckPassed,
    computedClosing,
    statedClosing,
    computedTotalCredits,
    statedTotalCredits,
    computedTotalDebits,
    statedTotalDebits,
    rowStatuses,
  }
}

export function categorizeTransaction(row: ExtractionTransactionRow): TransactionCategory {
  const n = row.narration.toUpperCase()
  if (/\bBOUNCE\b|\bRETURN\b|\bINSUFFICIENT\b|\bDISHONOUR\b/.test(n)) {
    return 'bounce-return'
  }
  if (row.credit > 0 && /\bSALARY\b|\bPAYROLL\b/.test(n)) {
    return 'salary'
  }
  if (row.credit > 0 && /\bCASH DEPOSIT\b|\bCOUNTER\b/.test(n)) {
    return 'cash-deposit'
  }
  if (row.credit > 0 && /\bINVOICE\b|\bSETTLEMENT\b|\bRETAINER\b|\bRECEIPT\b/.test(n)) {
    return 'business-credit'
  }
  if (row.debit > 0 && /\bNACH\b|\bEMI\b|\bACH\b/.test(n)) {
    return 'emi-nach'
  }
  if (row.debit > 0 && /\bCHARGE\b|\bFEE\b/.test(n)) {
    return 'charges'
  }
  if (/\bUPI\b/.test(n)) {
    return 'upi'
  }
  return 'other'
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

function extractMonthKey(dateStr: string): string {
  const parts = dateStr.trim().split(/\s+/)
  if (parts.length >= 3) return `${parts[1]} ${parts[2]}`
  return dateStr
}

function extractDayOfMonth(dateStr: string): number {
  const day = Number.parseInt(dateStr.trim().split(/\s+/)[0] ?? '0', 10)
  return Number.isFinite(day) ? day : 0
}

export function computeMonthlyEmi(
  principal: number,
  annualRatePct: number,
  tenureMonths: number,
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0
  const monthlyRate = annualRatePct / 100 / 12
  if (monthlyRate <= 0) return Math.round(principal / tenureMonths)
  const factor = Math.pow(1 + monthlyRate, tenureMonths)
  return Math.round((principal * monthlyRate * factor) / (factor - 1))
}

export function computeMaxAffordablePrincipal(
  maxEmi: number,
  annualRatePct: number,
  tenureMonths: number,
): number {
  if (maxEmi <= 0 || tenureMonths <= 0) return 0
  const monthlyRate = annualRatePct / 100 / 12
  if (monthlyRate <= 0) return Math.floor((maxEmi * tenureMonths) / 5000) * 5000
  const factor = Math.pow(1 + monthlyRate, tenureMonths)
  const rawPrincipal = (maxEmi * (factor - 1)) / (monthlyRate * factor)
  return Math.max(0, Math.floor(rawPrincipal / 5000) * 5000)
}

export function computeCashflowMetrics(
  rows: readonly ExtractionTransactionRow[],
  application: ApplicationExtract,
  policy: UnderwritingPolicyConfig = underwritingPolicy,
): CashflowMetrics {
  const categorized: CategorizedTransaction[] = rows.map((row) => ({
    ...row,
    category: categorizeTransaction(row),
  }))

  const monthOrder: string[] = []
  const seenMonths = new Set<string>()
  const monthEndMap = new Map<string, number>()

  for (const row of categorized) {
    const mk = extractMonthKey(row.date)
    if (!seenMonths.has(mk)) {
      seenMonths.add(mk)
      monthOrder.push(mk)
    }
    monthEndMap.set(mk, row.balance)
  }

  const salaryRows = categorized.filter((r) => r.category === 'salary')
  const salaryCreditsByMonth = new Map<string, number>()
  for (const row of salaryRows) {
    const mk = extractMonthKey(row.date)
    salaryCreditsByMonth.set(mk, (salaryCreditsByMonth.get(mk) ?? 0) + row.credit)
  }

  const businessOrCashCreditsByMonth = new Map<string, number>()
  for (const mk of monthOrder) {
    businessOrCashCreditsByMonth.set(mk, 0)
  }
  for (const row of categorized) {
    if (row.credit > 0) {
      const mk = extractMonthKey(row.date)
      businessOrCashCreditsByMonth.set(mk, (businessOrCashCreditsByMonth.get(mk) ?? 0) + row.credit)
    }
  }

  const isSalariedCredits = salaryRows.length >= 2 && application.employmentType === 'salaried'
  const monthlyIncomeSeries = isSalariedCredits
    ? Array.from(salaryCreditsByMonth.values())
    : monthOrder.map((mk) => businessOrCashCreditsByMonth.get(mk) ?? 0)

  const verifiedMonthlyIncome = median(monthlyIncomeSeries)

  const meanIncome =
    monthlyIncomeSeries.length > 0
      ? monthlyIncomeSeries.reduce((a, b) => a + b, 0) / monthlyIncomeSeries.length
      : 0
  const variance =
    monthlyIncomeSeries.length > 0 && meanIncome > 0
      ? monthlyIncomeSeries.reduce((acc, v) => acc + Math.pow(v - meanIncome, 2), 0) /
        monthlyIncomeSeries.length
      : 0
  const incomeCvPct =
    meanIncome > 0 ? Number(((Math.sqrt(variance) / meanIncome) * 100).toFixed(1)) : 0

  // Recurring EMI/NACH streams across >= 2 distinct months
  const emiGroups = new Map<string, { months: Set<string>; amounts: number[] }>()
  for (const row of categorized) {
    if (row.category === 'emi-nach' && row.debit > 0) {
      const key = row.narration.trim().toUpperCase()
      const entry = emiGroups.get(key) ?? { months: new Set(), amounts: [] }
      entry.months.add(extractMonthKey(row.date))
      entry.amounts.push(row.debit)
      emiGroups.set(key, entry)
    }
  }

  const recurringStreams: { key: string; monthlyAmount: number }[] = []
  for (const [key, data] of emiGroups.entries()) {
    if (data.months.size >= 2) {
      recurringStreams.push({ key, monthlyAmount: median(data.amounts) })
    }
  }

  const observedMonthlyObligations = recurringStreams.reduce((sum, s) => sum + s.monthlyAmount, 0)

  // Estimate count of undeclared obligation streams beyond declared obligations
  const sortedStreams = [...recurringStreams].sort((a, b) => b.monthlyAmount - a.monthlyAmount)
  let remainingDeclared = application.declaredMonthlyObligations
  const undeclaredKeys = new Set<string>()
  for (const stream of sortedStreams) {
    if (remainingDeclared + 100 >= stream.monthlyAmount) {
      remainingDeclared = Math.max(0, remainingDeclared - stream.monthlyAmount)
    } else {
      undeclaredKeys.add(stream.key)
    }
  }

  const annotatedCategorized = categorized.map((row) =>
    row.category === 'emi-nach' && undeclaredKeys.has(row.narration.trim().toUpperCase())
      ? { ...row, isUndeclaredObligation: true }
      : row,
  )

  const bounceCount = categorized.filter((r) => r.category === 'bounce-return').length
  const monthEndValues = monthOrder.map((mk) => monthEndMap.get(mk) ?? 0)
  const averageMonthEndBalance =
    monthEndValues.length > 0
      ? Math.round(monthEndValues.reduce((a, b) => a + b, 0) / monthEndValues.length)
      : 0
  const minimumMonthEndBalance = monthEndValues.length > 0 ? Math.min(...monthEndValues) : 0

  const totalCredits = categorized.reduce((sum, r) => sum + r.credit, 0)
  const totalCashDeposits = categorized
    .filter((r) => r.category === 'cash-deposit')
    .reduce((sum, r) => sum + r.credit, 0)
  const cashDepositSharePct =
    totalCredits > 0 ? Number(((totalCashDeposits / totalCredits) * 100).toFixed(1)) : 0

  const proposedEmi = computeMonthlyEmi(
    application.requestedAmount,
    policy.assumedAnnualRatePct,
    application.tenureMonths,
  )
  const obligationsForFoir = Math.max(
    observedMonthlyObligations,
    application.declaredMonthlyObligations,
  )
  const foirPct =
    verifiedMonthlyIncome > 0
      ? Number((((obligationsForFoir + proposedEmi) / verifiedMonthlyIncome) * 100).toFixed(1))
      : 100

  const roundSalaries = salaryRows.filter((r) => r.credit > 0 && r.credit % 1000 === 0).length
  const roundSalarySharePct =
    salaryRows.length > 0 ? Math.round((roundSalaries / salaryRows.length) * 100) : 0
  const salaryDays = salaryRows.map((r) => extractDayOfMonth(r.date)).filter((d) => d > 0)
  const salaryDaySpreadDays =
    salaryDays.length > 1 ? Math.max(...salaryDays) - Math.min(...salaryDays) : 0

  return {
    categorized: annotatedCategorized,
    verifiedMonthlyIncome,
    incomeSourceLabel: isSalariedCredits
      ? 'Median monthly salary credits'
      : 'Median monthly bank credits',
    incomeMonthlySeries: monthlyIncomeSeries,
    incomeCvPct,
    observedMonthlyObligations,
    undeclaredObligationsCount: undeclaredKeys.size,
    undeclaredObligationsAmount: Math.max(
      0,
      observedMonthlyObligations - application.declaredMonthlyObligations,
    ),
    bounceCount,
    averageMonthEndBalance,
    minimumMonthEndBalance,
    cashDepositSharePct,
    proposedEmi,
    foirPct,
    foirLimitPct: policy.foirLimitPct,
    roundSalarySharePct,
    salaryDaySpreadDays,
  }
}

function significantNameTokens(name: string): string[] {
  const stopWords = new Set([
    'pvt',
    'ltd',
    'llp',
    'inc',
    'co',
    'corp',
    'neft',
    'salary',
    'payroll',
    'imps',
    'trading',
    'demo',
  ])
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !stopWords.has(token))
}

function pctDiff(a: number, b: number): number {
  if (b <= 0) return 0
  return (Math.abs(a - b) / b) * 100
}

export function evaluateCrossChecks(params: {
  application: ApplicationExtract
  metrics: CashflowMetrics
  rows: readonly CategorizedTransaction[]
  salarySlip?: SalarySlipExtract
  itrSummary?: ItrExtract
  gstSummary?: GstExtract
  bureauSummary?: BureauExtract
  hasSalarySlip: boolean
  hasBureau: boolean
  hasItr: boolean
  hasGst: boolean
  policy?: UnderwritingPolicyConfig
}): CrossCheckItem[] {
  const policy = params.policy ?? underwritingPolicy
  const { application, metrics, rows } = params
  const items: CrossCheckItem[] = []

  // 1. Declared income vs bank verified income
  const declaredDiffPct = pctDiff(metrics.verifiedMonthlyIncome, application.declaredMonthlyIncome)
  const incomeDeclaredPass = declaredDiffPct <= policy.incomeTolerancePct
  items.push({
    id: 'declared-vs-bank-income',
    label: 'Declared vs bank income',
    status: incomeDeclaredPass ? 'pass' : 'flag',
    tag: 'live',
    detail: incomeDeclaredPass
      ? `Declared ${formatInrDisplay(application.declaredMonthlyIncome)} aligns with verified ${formatInrDisplay(metrics.verifiedMonthlyIncome)} (${declaredDiffPct.toFixed(1)}% variance).`
      : `Declared ${formatInrDisplay(application.declaredMonthlyIncome)} differs from verified bank income ${formatInrDisplay(metrics.verifiedMonthlyIncome)} by ${declaredDiffPct.toFixed(1)}%.`,
  })

  // 2. Salary slip vs bank credits
  if (!params.hasSalarySlip || !params.salarySlip) {
    items.push({
      id: 'slip-vs-bank-income',
      label: 'Salary slip vs bank credits',
      status: 'skipped',
      detail: 'Skipped (document not provided)',
    })
  } else {
    const slipDiff = pctDiff(metrics.verifiedMonthlyIncome, params.salarySlip.netPay)
    const slipPass = slipDiff <= policy.incomeTolerancePct
    items.push({
      id: 'slip-vs-bank-income',
      label: 'Salary slip vs bank credits',
      status: slipPass ? 'pass' : 'flag',
      tag: 'live',
      detail: slipPass
        ? `Salary slip net pay (${formatInrDisplay(params.salarySlip.netPay)}) matches bank credits (${formatInrDisplay(metrics.verifiedMonthlyIncome)}).`
        : `Salary slip net pay (${formatInrDisplay(params.salarySlip.netPay)}) diverges from bank credits (${formatInrDisplay(metrics.verifiedMonthlyIncome)}) by ${slipDiff.toFixed(1)}%.`,
    })
  }

  // 3. ITR summary vs slip / bank income
  if (!params.hasItr || !params.itrSummary) {
    items.push({
      id: 'itr-vs-income',
      label: 'ITR income vs declared/slip',
      status: 'skipped',
      detail: 'Skipped (document not provided)',
    })
  } else {
    const refMonthly =
      params.hasSalarySlip && params.salarySlip
        ? params.salarySlip.netPay
        : metrics.verifiedMonthlyIncome
    const itrDiff = pctDiff(params.itrSummary.monthlyEquivalentIncome, refMonthly)
    const itrPass = itrDiff <= policy.incomeTolerancePct
    items.push({
      id: 'itr-vs-income',
      label: 'ITR income vs declared/slip',
      status: itrPass ? 'pass' : 'flag',
      tag: 'live',
      detail: itrPass
        ? `ITR implied income (${formatInrDisplay(params.itrSummary.monthlyEquivalentIncome)}/mo) reconciles within tolerance.`
        : `ITR annual income ${formatInrDisplay(params.itrSummary.annualGrossIncome)} (${formatInrDisplay(params.itrSummary.monthlyEquivalentIncome)}/mo) is ${itrDiff.toFixed(1)}% below claimed ${formatInrDisplay(refMonthly)}/mo.`,
    })
  }

  // 4. Employer name consistency (application + slip + salary narrations)
  if (application.employmentType === 'salaried') {
    const salaryNarrations = rows.filter((r) => r.category === 'salary').map((r) => r.narration)
    const appTokens = significantNameTokens(application.employerOrBusiness)
    const narrationTokens = salaryNarrations.flatMap((n) => significantNameTokens(n))
    const hasOverlap =
      narrationTokens.length === 0 || appTokens.some((token) => narrationTokens.includes(token))
    const slipEmployerOk =
      !params.hasSalarySlip ||
      !params.salarySlip ||
      significantNameTokens(params.salarySlip.employerName).some((t) => appTokens.includes(t))

    items.push({
      id: 'employer-consistency',
      label: 'Employer name consistency',
      status: hasOverlap && slipEmployerOk ? 'pass' : 'flag',
      tag: 'live',
      detail:
        hasOverlap && slipEmployerOk
          ? `Application (${application.employerOrBusiness}) aligns with payroll narrations.`
          : `Application names "${application.employerOrBusiness}" whereas bank payroll narrations reference "${salaryNarrations[0] ?? 'another entity'}".`,
    })
  }

  // 5. Mechanical round credit pattern
  if (application.employmentType === 'salaried') {
    const mechanical =
      metrics.roundSalarySharePct >= policy.roundingPatternThresholdPct &&
      metrics.salaryDaySpreadDays === 0
    items.push({
      id: 'credit-regularity',
      label: 'Credit regularity & rounding',
      status: mechanical ? 'flag' : 'pass',
      tag: 'live',
      detail: mechanical
        ? `${metrics.roundSalarySharePct}% of salary credits are exact ₹1,000 multiples landing on the same calendar day (spread ${metrics.salaryDaySpreadDays} days).`
        : `Salary credits show natural net-pay cents/variation (${metrics.roundSalarySharePct}% round) across business days.`,
    })
  }

  // 6. Declared vs observed obligations (+ optional bureau)
  const obDiff = pctDiff(metrics.observedMonthlyObligations, application.declaredMonthlyObligations)
  const obPass = metrics.undeclaredObligationsCount === 0 && obDiff <= policy.obligationTolerancePct
  const bureauText =
    params.hasBureau && params.bureauSummary
      ? ` Bureau reports ${params.bureauSummary.activeLoansCount} active loans totaling ${formatInrDisplay(params.bureauSummary.totalReportedMonthlyEmi)}/mo.`
      : ' Bureau summary skipped (document not provided).'
  items.push({
    id: 'obligations-consistency',
    label: 'Declared vs observed obligations',
    status: obPass ? 'pass' : 'flag',
    tag: 'live',
    detail: obPass
      ? `Declared ${formatInrDisplay(application.declaredMonthlyObligations)} matches observed recurring debits (${formatInrDisplay(metrics.observedMonthlyObligations)}).${bureauText}`
      : `Observed recurring EMI/NACH debits total ${formatInrDisplay(metrics.observedMonthlyObligations)}/mo vs ${formatInrDisplay(application.declaredMonthlyObligations)} declared (${metrics.undeclaredObligationsCount} undeclared stream(s)).${bureauText}`,
  })

  // 7. GST turnover vs bank credits
  if (!params.hasGst || !params.gstSummary) {
    items.push({
      id: 'gst-vs-bank-credits',
      label: 'GST turnover vs bank credits',
      status: 'skipped',
      detail: 'Skipped (document not provided)',
    })
  } else {
    const totalCredits = rows.reduce((sum, r) => sum + r.credit, 0)
    const gapPct = pctDiff(totalCredits, params.gstSummary.declaredSixMonthTurnover)
    const gstPass = gapPct <= policy.turnoverReconciliationTolerancePct
    items.push({
      id: 'gst-vs-bank-credits',
      label: 'GST turnover vs bank credits',
      status: gstPass ? 'pass' : 'flag',
      tag: 'live',
      detail: gstPass
        ? `6-month bank credits (${formatInrDisplay(totalCredits)}) reconcile with GST turnover (${formatInrDisplay(params.gstSummary.declaredSixMonthTurnover)}).`
        : `6-month GST turnover (${formatInrDisplay(params.gstSummary.declaredSixMonthTurnover)}) exceeds bank credits (${formatInrDisplay(totalCredits)}) by ${gapPct.toFixed(1)}%.`,
    })
  }

  return items
}

export function buildFlags(params: {
  arithmetic: ArithmeticCheckResult
  metrics: CashflowMetrics
  crossChecks: readonly CrossCheckItem[]
  extractionRecord: ExtractionRecord
  application: ApplicationExtract
  hasBureau: boolean
  policy?: UnderwritingPolicyConfig
}): UnderwritingFlag[] {
  const policy = params.policy ?? underwritingPolicy
  const { arithmetic, metrics, crossChecks, extractionRecord, application } = params
  const flags: UnderwritingFlag[] = []

  // 1. Arithmetic failure -> high tampering risk
  if (!arithmetic.passed && arithmetic.firstFailingRow) {
    const f = arithmetic.firstFailingRow
    flags.push({
      id: 'arithmetic-break',
      category: 'tampering',
      severity: 'high',
      title: `Running balance breaks at Row ${f.rowNumber}`,
      reason: `Row ${f.rowNumber} (${f.date}) expected balance ${formatInrDisplay(f.expectedBalance)} but found ${formatInrDisplay(f.foundBalance)} (delta ${formatInrDisplay(Math.abs(f.difference))}).`,
      evidence: [`Row ${f.rowNumber}`, 'Bank statement ledger'],
      whyItMatters:
        'A broken running balance indicates missing rows or manual alteration to printed figures.',
    })
  } else if (!arithmetic.passed && !arithmetic.summaryCheckPassed) {
    flags.push({
      id: 'summary-mismatch',
      category: 'tampering',
      severity: 'high',
      title: 'Statement summary totals do not reconcile',
      reason: `Computed closing ${formatInrDisplay(arithmetic.computedClosing)} differs from stated summary closing ${formatInrDisplay(arithmetic.statedClosing)}.`,
      evidence: ['Statement summary box', 'Closing balance'],
      whyItMatters:
        'Summary box discrepancies signal that transaction rows were modified without updating statement totals.',
    })
  }

  // 2. Recorded PDF integrity signals
  for (const finding of extractionRecord.integrityFindings) {
    flags.push({
      id: `integrity-${finding.id}`,
      category: 'tampering',
      severity: finding.severity,
      title: finding.label,
      reason: finding.detail,
      evidence: ['Original PDF metadata', 'Bank statement'],
      whyItMatters:
        'Post-export PDF edits, mixed producers, or mismatched fonts are classic indicators of statement tampering.',
    })
  }

  // 3. Cross-check flags (ITR mismatch, employer mismatch, declared income variance, GST gap, round credits)
  const itrCheck = crossChecks.find((c) => c.id === 'itr-vs-income')
  if (itrCheck?.status === 'flag') {
    flags.push({
      id: 'coherence-itr-income',
      category: 'coherence',
      severity: 'high',
      title: 'ITR income materially lower than salary evidence',
      reason: itrCheck.detail,
      evidence: ['ITR summary', 'Salary slip', 'Bank statement'],
      whyItMatters:
        'Unexplained gaps between statutory tax filings and payroll credits suggest inflated income documentation.',
    })
  }

  const declaredIncomeCheck = crossChecks.find((c) => c.id === 'declared-vs-bank-income')
  if (declaredIncomeCheck?.status === 'flag') {
    flags.push({
      id: 'coherence-declared-income',
      category: 'coherence',
      severity: 'high',
      title: 'Declared income differs from verified bank credits',
      reason: declaredIncomeCheck.detail,
      evidence: ['Loan application', 'Bank statement'],
      whyItMatters:
        'Underwriting affordability against overstated declared income overstates true repayment capacity.',
    })
  }

  const empCheck = crossChecks.find((c) => c.id === 'employer-consistency')
  if (empCheck?.status === 'flag') {
    flags.push({
      id: 'coherence-employer',
      category: 'coherence',
      severity: 'high',
      title: 'Employer name mismatch across sources',
      reason: empCheck.detail,
      evidence: ['Loan application', 'Bank statement narrations'],
      whyItMatters:
        'Different employer identities across the application and payroll deposits require direct employment verification.',
    })
  }

  const regCheck = crossChecks.find((c) => c.id === 'credit-regularity')
  if (regCheck?.status === 'flag') {
    flags.push({
      id: 'coherence-round-pattern',
      category: 'coherence',
      severity: 'medium',
      title: 'Mechanically uniform round salary credits',
      reason: regCheck.detail,
      evidence: ['Bank statement salary credits'],
      whyItMatters:
        'Real salaried payroll typically varies slightly for TDS/PF deductions and business-day settlement timing.',
    })
  }

  // 4. Undeclared obligations
  if (metrics.undeclaredObligationsCount > 0 || metrics.undeclaredObligationsAmount > 0) {
    flags.push({
      id: 'undeclared-obligations',
      category: 'risk',
      severity: 'medium',
      title: `${metrics.undeclaredObligationsCount} undeclared recurring obligation(s) found`,
      reason: `Statement NACH/EMI debits show ${formatInrDisplay(metrics.observedMonthlyObligations)}/mo vs ${formatInrDisplay(application.declaredMonthlyObligations)} declared (${formatInrDisplay(metrics.undeclaredObligationsAmount)} undisclosed).`,
      evidence: ['Bank statement NACH/EMI debits', 'Loan application'],
      whyItMatters: 'Undisclosed debt service consumes disposable income and masks true leverage.',
    })
  }

  // 5. Bounces
  if (metrics.bounceCount > 0) {
    flags.push({
      id: 'payment-bounces',
      category: 'risk',
      severity: 'medium',
      title: `${metrics.bounceCount} bounced payment return(s) in statement`,
      reason: `Detected ${metrics.bounceCount} NACH/EMI return or insufficient-funds entries during the 6-month window.`,
      evidence: ['Statement return rows'],
      whyItMatters:
        'Repeated NACH/ECS returns demonstrate tight cash buffers and near-term delinquency risk.',
    })
  }

  // 6. Thin month-end buffer
  if (metrics.minimumMonthEndBalance < metrics.proposedEmi * policy.thinMonthEndBufferMultiplier) {
    flags.push({
      id: 'thin-month-end-balance',
      category: 'risk',
      severity: 'medium',
      title: 'Thin month-end liquidity buffer',
      reason: `Minimum month-end balance (${formatInrDisplay(metrics.minimumMonthEndBalance)}) falls below 1x proposed EMI (${formatInrDisplay(metrics.proposedEmi)}).`,
      evidence: ['Month-end ledger balances'],
      whyItMatters:
        'Low month-end balances leave little cushion against unexpected expenses or delayed inflows.',
    })
  }

  // 7. FOIR breach
  if (metrics.foirPct > policy.foirLimitPct) {
    flags.push({
      id: 'foir-above-limit',
      category: 'foir',
      severity: 'high',
      title: `FOIR ${metrics.foirPct}% exceeds ${policy.foirLimitPct}% illustrative limit`,
      reason: `Total monthly obligations (${formatInrDisplay(Math.max(metrics.observedMonthlyObligations, application.declaredMonthlyObligations) + metrics.proposedEmi)}) consume ${metrics.foirPct}% of verified income (${formatInrDisplay(metrics.verifiedMonthlyIncome)}).`,
      evidence: ['Obligations schedule', 'Proposed EMI calculation'],
      whyItMatters:
        'Requiring more than half of verified monthly income for debt service elevates repayment stress.',
    })
  }

  // 8. Income variability
  if (metrics.incomeCvPct > policy.minIncomeVariabilityCvPct) {
    flags.push({
      id: 'high-income-variability',
      category: 'risk',
      severity: 'medium',
      title: `High monthly credit variability (CV ${metrics.incomeCvPct}%)`,
      reason: `Monthly business credits vary substantially across the 6-month period (CV ${metrics.incomeCvPct}% vs ${policy.minIncomeVariabilityCvPct}% threshold).`,
      evidence: ['Monthly credit series'],
      whyItMatters:
        'Volatile cashflows require conservative income haircuts or buffer verification.',
    })
  }

  // 9. High cash share
  if (metrics.cashDepositSharePct >= policy.cashShareThresholdPct) {
    flags.push({
      id: 'high-cash-deposit-share',
      category: 'risk',
      severity: 'medium',
      title: `High cash deposit share (${metrics.cashDepositSharePct}% of credits)`,
      reason: `${metrics.cashDepositSharePct}% of total bank credits originate from counter cash deposits (threshold ${policy.cashShareThresholdPct}%).`,
      evidence: ['Cash deposit credit rows'],
      whyItMatters:
        'Heavy cash deposits are harder to trace back to verifiable commercial invoices.',
    })
  }

  // 10. Thin bureau history
  if (
    params.hasBureau &&
    extractionRecord.bureauSummary &&
    extractionRecord.bureauSummary.historyMonths <= policy.thinBureauHistoryMonths
  ) {
    flags.push({
      id: 'thin-bureau-history',
      category: 'risk',
      severity: 'medium',
      title: `Thin credit history (${extractionRecord.bureauSummary.historyMonths} months)`,
      reason: `Synthetic bureau shows only ${extractionRecord.bureauSummary.historyMonths} months of credit history (threshold ${policy.thinBureauHistoryMonths} months).`,
      evidence: ['Bureau summary'],
      whyItMatters:
        'Short bureau depth limits historical evidence of repayment behaviour across cycles.',
    })
  }

  // 11. GST turnover gap
  const gstCheck = crossChecks.find((c) => c.id === 'gst-vs-bank-credits')
  if (gstCheck?.status === 'flag') {
    flags.push({
      id: 'gst-turnover-gap',
      category: 'risk',
      severity: 'medium',
      title: 'GST declared turnover does not reconcile with bank credits',
      reason: gstCheck.detail,
      evidence: ['GST summary', 'Bank credits'],
      whyItMatters:
        'A divergence between GST filings and bank credits may indicate secondary accounts or uncollected receivables.',
    })
  }

  const rank = { high: 0, medium: 1, low: 2 } as const
  return flags.sort((a, b) => rank[a.severity] - rank[b.severity])
}

export function suggestNextAction(
  flags: readonly UnderwritingFlag[],
  metrics: CashflowMetrics,
  application: ApplicationExtract,
  policy: UnderwritingPolicyConfig = underwritingPolicy,
): NextActionSuggestion {
  const hasTamperingHigh = flags.some((f) => f.severity === 'high' && f.category === 'tampering')
  if (hasTamperingHigh) {
    return {
      label: 'Suggested next action',
      text: 'Do not proceed. Request the original statement directly from the bank or via Account Aggregator.',
      basis: 'tampering',
    }
  }

  const hasCoherenceHigh = flags.some((f) => f.severity === 'high' && f.category === 'coherence')
  if (hasCoherenceHigh) {
    return {
      label: 'Suggested next action',
      text: 'Escalate: verify income at source before sanction',
      basis: 'coherence',
    }
  }

  if (metrics.foirPct > policy.foirLimitPct) {
    const existingObligations = Math.max(
      metrics.observedMonthlyObligations,
      application.declaredMonthlyObligations,
    )
    const maxAllowableObligations = (metrics.verifiedMonthlyIncome * policy.foirLimitPct) / 100
    const maxProposedEmi = Math.max(0, maxAllowableObligations - existingObligations)
    const counterOfferAmount = computeMaxAffordablePrincipal(
      maxProposedEmi,
      policy.assumedAnnualRatePct,
      application.tenureMonths,
    )
    if (counterOfferAmount > 0 && counterOfferAmount < application.requestedAmount) {
      return {
        label: 'Suggested next action',
        text: `Counter-offer: reduce the amount to ${formatInrDisplay(counterOfferAmount)} to stay within the policy limit`,
        counterOfferAmount,
        basis: 'foir',
      }
    }
    return {
      label: 'Suggested next action',
      text: 'Escalate: verify income at source before sanction',
      basis: 'foir',
    }
  }

  const mediumOrHigh = flags.filter((f) => f.severity === 'high' || f.severity === 'medium')
  if (mediumOrHigh.length > 0) {
    const specificItems = mediumOrHigh
      .slice(0, 3)
      .map((f) => f.title.toLowerCase())
      .join('; ')
    return {
      label: 'Suggested next action',
      text: `Manual review: verify ${specificItems}`,
      basis: 'manual-review',
    }
  }

  return {
    label: 'Suggested next action',
    text: 'Proceed to sanction checks',
    basis: 'proceed',
  }
}

export function buildConceptSummary(params: {
  application: ApplicationExtract
  arithmetic: ArithmeticCheckResult
  metrics: CashflowMetrics
  flags: readonly UnderwritingFlag[]
  nextAction: NextActionSuggestion
}): string {
  const { application, arithmetic, metrics, flags, nextAction } = params
  const arithmeticLine = arithmetic.passed
    ? 'Statement running balance and summary totals verified cleanly.'
    : arithmetic.firstFailingRow
      ? `Running-balance break detected at Row ${arithmetic.firstFailingRow.rowNumber} (expected ${formatInrDisplay(arithmetic.firstFailingRow.expectedBalance)}, found ${formatInrDisplay(arithmetic.firstFailingRow.foundBalance)}).`
      : 'Statement summary totals do not reconcile.'

  const flagCount = flags.filter((f) => f.severity === 'high' || f.severity === 'medium').length
  const flagLine =
    flagCount === 0
      ? 'Zero material flags raised across supplied documents.'
      : `${flagCount} material flag(s) raised; FOIR is ${metrics.foirPct}% against the ${metrics.foirLimitPct}% illustrative limit.`

  return [
    `${application.applicantName} requested ${formatInrDisplay(application.requestedAmount)} over ${application.tenureMonths} months (proposed EMI ${formatInrDisplay(metrics.proposedEmi)}).`,
    arithmeticLine,
    `Verified monthly income: ${formatInrDisplay(metrics.verifiedMonthlyIncome)}; observed recurring obligations: ${formatInrDisplay(metrics.observedMonthlyObligations)}.`,
    flagLine,
    `Suggested next action: ${nextAction.text}`,
  ].join(' ')
}

export async function fetchAndVerifyExtractionRecord(pack: Pack): Promise<ExtractionRecord> {
  if (!pack.extractionRecord) {
    throw new Error(`Pack "${pack.id}" is missing an extractionRecord reference.`)
  }
  const response = await fetch(pack.extractionRecord.path)
  if (!response.ok) {
    throw new Error(`Failed to fetch extraction record for ${pack.id} (${response.status}).`)
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actualHash = await computeSha256(bytes)
  if (
    actualHash !== null &&
    actualHash.toLowerCase() !== pack.extractionRecord.sha256.toLowerCase()
  ) {
    throw new Error(`Extraction record SHA-256 verification failed for pack "${pack.id}".`)
  }
  const decoded = new TextDecoder().decode(bytes)
  return JSON.parse(decoded) as ExtractionRecord
}
