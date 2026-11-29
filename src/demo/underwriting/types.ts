import type { AuditTag, RecognizedFile } from '@/demo/types'

export type TransactionCategory =
  | 'salary'
  | 'business-credit'
  | 'emi-nach'
  | 'bounce-return'
  | 'cash-deposit'
  | 'upi'
  | 'charges'
  | 'other'

export interface ExtractionTransactionRow {
  rowNumber: number
  date: string
  narration: string
  debit: number
  credit: number
  balance: number
}

export interface CategorizedTransaction extends ExtractionTransactionRow {
  category: TransactionCategory
  isUndeclaredObligation?: boolean
}

export interface PdfMetadataSnapshot {
  title: string
  producer: string
  pageProducers: readonly string[]
  creationDate: string
  modificationDate: string
  fontsUsed: readonly string[]
  secondFontCells: readonly {
    rowNumber: number
    columns: readonly string[]
    font: string
  }[]
  pageCount: number
}

export interface IntegrityFinding {
  id: string
  severity: 'high' | 'medium' | 'low'
  label: string
  detail: string
}

export interface ApplicationExtract {
  applicantName: string
  applicantId: string
  employerOrBusiness: string
  employmentType: 'salaried' | 'self-employed'
  declaredMonthlyIncome: number
  declaredMonthlyObligations: number
  requestedAmount: number
  tenureMonths: number
}

export interface SalarySlipExtract {
  employeeName: string
  employerName: string
  monthLabel: string
  grossPay: number
  deductions: number
  netPay: number
}

export interface BureauExtract {
  historyMonths: number
  activeLoansCount: number
  totalReportedMonthlyEmi: number
  bouncesLast6Months: number
  enquiriesLast6Months: number
}

export interface ItrExtract {
  assessmentYear: string
  referenceId: string
  annualGrossIncome: number
  monthlyEquivalentIncome: number
}

export interface GstExtract {
  referenceId: string
  periodLabel: string
  declaredSixMonthTurnover: number
}

export interface ExtractionRecord {
  version: 1
  packId: string
  persona: string
  accountNumber: string
  periodLabel: string
  statementSummary: {
    openingBalance: number
    closingBalance: number
    totalCredits: number
    totalDebits: number
    transactionCount: number
    monthEndBalances: readonly { month: string; balance: number }[]
  }
  transactions: readonly ExtractionTransactionRow[]
  application: ApplicationExtract
  salarySlip?: SalarySlipExtract
  bureauSummary?: BureauExtract
  itrSummary?: ItrExtract
  gstSummary?: GstExtract
  pdfMetadata: PdfMetadataSnapshot
  integrityFindings: readonly IntegrityFinding[]
}

export type UnderwritingEdit =
  | {
      kind: 'transaction'
      rowNumber: number
      field: 'debit' | 'credit' | 'balance'
      oldValue: number
      newValue: number
    }
  | {
      kind: 'application'
      field: 'declaredMonthlyIncome' | 'declaredMonthlyObligations'
      oldValue: number
      newValue: number
    }

export interface UnderwritingInput {
  packId: string
  recognized: readonly RecognizedFile[]
  txOverrides: Readonly<Record<number, { debit?: number; credit?: number; balance?: number }>>
  applicationOverrides: {
    declaredMonthlyIncome?: number
    declaredMonthlyObligations?: number
  }
  pendingEditAuditMessage?: string
  editHistory: readonly string[]
}

export interface ArithmeticCheckResult {
  passed: boolean
  firstFailingRow?: {
    rowNumber: number
    date: string
    narration: string
    expectedBalance: number
    foundBalance: number
    difference: number
  }
  summaryCheckPassed: boolean
  computedClosing: number
  statedClosing: number
  computedTotalCredits: number
  statedTotalCredits: number
  computedTotalDebits: number
  statedTotalDebits: number
  rowStatuses: readonly {
    rowNumber: number
    ok: boolean
    expectedBalance: number
    foundBalance: number
  }[]
}

export interface CashflowMetrics {
  categorized: readonly CategorizedTransaction[]
  verifiedMonthlyIncome: number
  incomeSourceLabel: string
  incomeMonthlySeries: readonly number[]
  incomeCvPct: number
  observedMonthlyObligations: number
  undeclaredObligationsCount: number
  undeclaredObligationsAmount: number
  bounceCount: number
  averageMonthEndBalance: number
  minimumMonthEndBalance: number
  cashDepositSharePct: number
  proposedEmi: number
  foirPct: number
  foirLimitPct: number
  roundSalarySharePct: number
  salaryDaySpreadDays: number
}

export type CrossCheckStatus = 'pass' | 'flag' | 'skipped'

export interface CrossCheckItem {
  id: string
  label: string
  status: CrossCheckStatus
  detail: string
  tag?: AuditTag
}

export type FlagCategory = 'tampering' | 'coherence' | 'foir' | 'risk'
export type FlagSeverity = 'high' | 'medium' | 'low'

export interface UnderwritingFlag {
  id: string
  category: FlagCategory
  severity: FlagSeverity
  title: string
  reason: string
  evidence: readonly string[]
  whyItMatters: string
}

export interface NextActionSuggestion {
  label: 'Suggested next action'
  text: string
  counterOfferAmount?: number
  basis: 'tampering' | 'coherence' | 'foir' | 'manual-review' | 'proceed'
}

export interface UnderwritingState {
  packId: string
  packTitle: string
  persona: string
  fileLabels: readonly string[]
  optionalDocs: {
    hasSalarySlip: boolean
    hasBureau: boolean
    hasItr: boolean
    hasGst: boolean
  }
  extractionRecord: ExtractionRecord | null
  effectiveTransactions: readonly CategorizedTransaction[]
  effectiveApplication: ApplicationExtract | null
  arithmetic: ArithmeticCheckResult | null
  metrics: CashflowMetrics | null
  crossChecks: readonly CrossCheckItem[]
  flags: readonly UnderwritingFlag[]
  conceptSummary: string
  nextAction: NextActionSuggestion | null
  analystDecision: {
    choice: 'Approve' | 'Refer' | 'Reject'
    note: string
  } | null
  editCount: number
  editHistory: readonly string[]
}
