export interface StatementRow {
  id: string
  rowNumber: number
  date: string
  narration: string
  debit: number
  credit: number
  balance: number
}

export interface SampleStatementMeta {
  bankName: string
  accountHolder: string
  accountMask: string
  currency: 'INR'
  label: string
}

export interface RunningBalanceMismatch {
  row: StatementRow
  rowIndex: number
  previousBalance: number
  expectedBalance: number
  foundBalance: number
  difference: number
}

export const sampleStatementMeta: SampleStatementMeta = {
  bankName: 'Sample Bank',
  accountHolder: 'A. Sample',
  accountMask: '•••• 4821',
  currency: 'INR',
  label: 'Sample data',
}

export const sampleStatementRows: readonly StatementRow[] = [
  {
    id: 'tx-1',
    rowNumber: 1,
    date: '02 Mar',
    narration: 'NEFT Receipt — Retail Settlement',
    debit: 0,
    credit: 245000,
    balance: 245000,
  },
  {
    id: 'tx-2',
    rowNumber: 2,
    date: '05 Mar',
    narration: 'UPI Vendor Payout — Supplies',
    debit: 32500,
    credit: 0,
    balance: 212500,
  },
  {
    id: 'tx-3',
    rowNumber: 3,
    date: '09 Mar',
    narration: 'IMPS Collection — Invoice 104',
    debit: 0,
    credit: 64000,
    balance: 276500,
  },
  {
    id: 'tx-4',
    rowNumber: 4,
    date: '14 Mar',
    narration: 'RTGS Supplier Payment',
    debit: 88000,
    credit: 0,
    balance: 188500,
  },
  {
    id: 'tx-5',
    rowNumber: 5,
    date: '18 Mar',
    narration: 'NEFT Settlement — Batch B',
    debit: 0,
    credit: 41500,
    balance: 240000,
  },
  {
    id: 'tx-6',
    rowNumber: 6,
    date: '21 Mar',
    narration: 'ACH Utility & Rent Debit',
    debit: 27500,
    credit: 0,
    balance: 212500,
  },
  {
    id: 'tx-7',
    rowNumber: 7,
    date: '25 Mar',
    narration: 'POS Settlement Credit',
    debit: 0,
    credit: 53000,
    balance: 265500,
  },
  {
    id: 'tx-8',
    rowNumber: 8,
    date: '29 Mar',
    narration: 'Payroll Transfer',
    debit: 74000,
    credit: 0,
    balance: 191500,
  },
] as const

export function verifyRunningBalance(rows: readonly StatementRow[]): RunningBalanceMismatch | null {
  for (let i = 1; i < rows.length; i += 1) {
    const prev = rows[i - 1]
    const current = rows[i]
    const expectedBalance = prev.balance - current.debit + current.credit
    if (expectedBalance !== current.balance) {
      return {
        row: current,
        rowIndex: i,
        previousBalance: prev.balance,
        expectedBalance,
        foundBalance: current.balance,
        difference: current.balance - expectedBalance,
      }
    }
  }
  return null
}

export function formatInrAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}
