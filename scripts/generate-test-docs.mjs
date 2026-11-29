import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument, PDFName, StandardFonts, degrees, rgb } from 'pdf-lib'
import { generateCompliancePacks } from './generate-compliance-docs.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'test-docs')

const FIXED_CREATED_AT = new Date('2026-10-01T10:00:00.000Z')
const EDITED_MODIFIED_AT = new Date('2026-10-03T18:42:15.000Z')
const STANDARD_PRODUCER = 'SampleBank PDF Core 1.0'
const STANDARD_CREATOR = 'SampleBank Synthetic Ledger Builder 1.0'
const EDITED_PRODUCER = 'QuickEdit PDF 2.4 (Modified Page 2)'
const WATERMARK_TEXT = 'SAMPLE \u2013 FOR DEMO ONLY'
const FOOTER_TEXT =
  'Synthetic document generated for the Avoid concept demo. Not a real bank statement.'

function createRng(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function formatInr(amount) {
  return `INR ${Number(amount).toLocaleString('en-IN')}`
}

function formatDate(year, monthIndex0, day) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  const dd = String(day).padStart(2, '0')
  return `${dd} ${months[monthIndex0]} ${year}`
}

function buildXmpMetadataXml({ producer, creator, createDateIso, modDateIso, title }) {
  return [
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '    <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    `      <pdf:Producer>${producer}</pdf:Producer>`,
    `      <xmp:CreatorTool>${creator}</xmp:CreatorTool>`,
    `      <xmp:CreateDate>${createDateIso}</xmp:CreateDate>`,
    `      <xmp:ModifyDate>${modDateIso}</xmp:ModifyDate>`,
    `      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title}</rdf:li></rdf:Alt></dc:title>`,
    '    </rdf:Description>',
    '  </rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="r"?>',
  ].join('\n')
}

function attachPageXmpMetadata(pdfDoc, page, metadataProps) {
  const xmlBytes = new TextEncoder().encode(buildXmpMetadataXml(metadataProps))
  const stream = pdfDoc.context.stream(xmlBytes, {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML'),
  })
  const ref = pdfDoc.context.register(stream)
  page.node.set(PDFName.of('Metadata'), ref)
}

function buildPackDatasets() {
  // Helper to synthesize realistic 6-month transactions from Apr 2026 to Sep 2026
  const monthsAprToSep = [3, 4, 5, 6, 7, 8]
  const monthNames = ['Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026']

  function buildStatementFromEvents(openingBalance, events) {
    // Sort deterministically by dateKey ascending, preserving sequence on ties
    const ordered = [...events].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    let running = openingBalance
    let totalCredits = 0
    let totalDebits = 0
    const transactions = []
    const monthEndBalances = []
    const lastByMonth = new Map()

    ordered.forEach((ev, idx) => {
      const debit = ev.debit ?? 0
      const credit = ev.credit ?? 0
      running = running - debit + credit
      totalCredits += credit
      totalDebits += debit
      const row = {
        rowNumber: idx + 1,
        date: ev.date,
        narration: ev.narration,
        debit,
        credit,
        balance: running,
      }
      transactions.push(row)
      lastByMonth.set(ev.monthIdx, running)
    })

    for (let m = 0; m < 6; m += 1) {
      monthEndBalances.push({
        month: monthNames[m],
        balance: lastByMonth.get(m) ?? openingBalance,
      })
    }

    return {
      openingBalance,
      closingBalance: running,
      totalCredits,
      totalDebits,
      transactionCount: transactions.length,
      monthEndBalances,
      transactions,
    }
  }

  // ---------------------------------------------------------------------------
  // 1. clean-salaried
  // ---------------------------------------------------------------------------
  const p1 = (() => {
    const rng = createRng(101)
    const salaries = [84820, 85150, 84940, 85210, 84890, 85310]
    const salaryDays = [1, 2, 1, 2, 1, 1]
    const events = []
    for (let mIdx = 0; mIdx < 6; mIdx += 1) {
      const mo = monthsAprToSep[mIdx]
      const mkKey = (d, seq) =>
        `2026-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}-${String(seq).padStart(2, '0')}`
      events.push({
        sortKey: mkKey(salaryDays[mIdx], 1),
        monthIdx: mIdx,
        date: formatDate(2026, mo, salaryDays[mIdx]),
        narration: 'NEFT SALARY KITEWORKS DEMO SOFTWARE',
        credit: salaries[mIdx],
        debit: 0,
      })
      events.push({
        sortKey: mkKey(5, 2),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 5),
        narration: 'NACH EMI DEMO HOUSING FIN',
        debit: 12500,
        credit: 0,
      })
      const dailyTemplates = [
        [7, 'UPI PAY SYNTHETIC GROCERS MART', 2400 + Math.floor(rng() * 1400)],
        [10, 'UPI UTILITY DEMO POWER BOARD', 1850 + Math.floor(rng() * 650)],
        [12, 'IMPS RENT EXAMPLE APARTMENTS', 18000],
        [14, 'ATM CASH WITHDRAWAL SAMPLE STN', 4000],
        [16, 'UPI PHARMACY MOCK WELLNESS', 1100 + Math.floor(rng() * 900)],
        [19, 'POS CARD DEMO TRANSIT FUEL', 2100 + Math.floor(rng() * 1200)],
        [21, 'UPI SYNTHETIC TELECOM BILL', 999],
        [23, 'UPI EXAMPLE COFFEE WORKS', 650 + Math.floor(rng() * 500)],
        [25, 'NEFT TRANSFER SAMPLE SIP INVEST', 8000],
        [28, 'UPI DEMO SUPERMARKET', 3100 + Math.floor(rng() * 1600)],
      ]
      dailyTemplates.forEach(([day, narration, amt], idx) => {
        events.push({
          sortKey: mkKey(day, idx + 3),
          monthIdx: mIdx,
          date: formatDate(2026, mo, day),
          narration,
          debit: amt,
          credit: 0,
        })
      })
    }
    const summary = buildStatementFromEvents(112000, events)
    return {
      id: 'clean-salaried',
      scenario: 'underwriting',
      title: 'Clean Salaried Profile',
      persona: 'Aarav Demo · Salaried Engineer',
      summary:
        'Salaried applicant with verified payroll credits, matched housing EMI obligations, zero bounces, and steady month-end liquidity.',
      tests: 'A clean file should produce no material flags.',
      accountNumber: 'SAMPLE-0001',
      periodLabel: '01 Apr 2026 - 30 Sep 2026',
      extraDocKinds: ['salary-slip'],
      statement: summary,
      application: {
        applicantName: 'Aarav Demo',
        applicantId: 'DEMO-APP-001',
        employerOrBusiness: 'Kiteworks Demo Software Pvt Ltd',
        employmentType: 'salaried',
        declaredMonthlyIncome: 85000,
        declaredMonthlyObligations: 12500,
        requestedAmount: 600000,
        tenureMonths: 48,
      },
      salarySlip: {
        employeeName: 'Aarav Demo',
        employerName: 'Kiteworks Demo Software Pvt Ltd',
        monthLabel: 'September 2026',
        grossPay: 94500,
        deductions: 9500,
        netPay: 85000,
      },
      bureauSummary: {
        historyMonths: 42,
        activeLoansCount: 1,
        totalReportedMonthlyEmi: 12500,
        bouncesLast6Months: 0,
        enquiriesLast6Months: 1,
      },
      integrityFindings: [],
      metadataOverride: null,
    }
  })()

  // ---------------------------------------------------------------------------
  // 2. perfect-on-paper
  // ---------------------------------------------------------------------------
  const p2 = (() => {
    const rng = createRng(202)
    const events = []
    for (let mIdx = 0; mIdx < 6; mIdx += 1) {
      const mo = monthsAprToSep[mIdx]
      const mkKey = (d, seq) =>
        `2026-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}-${String(seq).padStart(2, '0')}`
      // Exact round INR 120,000 on day 01 every month + mismatched employer string
      events.push({
        sortKey: mkKey(1, 1),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 1),
        narration: 'NEFT SALARY HORIZON CLOUD SYNTHETIC',
        credit: 120000,
        debit: 0,
      })
      events.push({
        sortKey: mkKey(6, 2),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 6),
        narration: 'NACH EMI DEMO AUTO LEASE',
        debit: 18000,
        credit: 0,
      })
      const spend = [
        [8, 'IMPS RENT MOCK TOWERS', 24000],
        [10, 'UPI SAMPLE GROCERY CHAIN', 3200 + Math.floor(rng() * 900)],
        [13, 'UPI SYNTHETIC ENERGY UTIL', 2100 + Math.floor(rng() * 500)],
        [15, 'ATM WITHDRAWAL SAMPLE PLAZA', 5000],
        [18, 'POS DEMO APPAREL STUDIO', 4200 + Math.floor(rng() * 1400)],
        [20, 'UPI MOCK BROADBAND', 1299],
        [22, 'NEFT TRANSFER SAMPLE MUTUAL', 12000],
        [24, 'UPI DEMO PHARMACY MART', 980 + Math.floor(rng() * 600)],
        [26, 'UPI SYNTHETIC DINING HOUSE', 1800 + Math.floor(rng() * 900)],
        [28, 'UPI SAMPLE MART OUTLET', 2600 + Math.floor(rng() * 800)],
      ]
      spend.forEach(([day, narration, amt], idx) => {
        events.push({
          sortKey: mkKey(day, idx + 3),
          monthIdx: mIdx,
          date: formatDate(2026, mo, day),
          narration,
          debit: amt,
          credit: 0,
        })
      })
    }
    const summary = buildStatementFromEvents(145000, events)
    return {
      id: 'perfect-on-paper',
      scenario: 'underwriting',
      title: 'Perfect On Paper (Cross-Source Mismatch)',
      persona: 'Meera Sample · Salaried Manager',
      summary:
        'Internally balanced bank ledger with clean metadata, but ITR annual income is sharply lower, salary narrations name a different employer, and pay credits show a mechanical round-number pattern.',
      tests: 'Looks perfect inside one document. Fails when sources are compared.',
      accountNumber: 'SAMPLE-0002',
      periodLabel: '01 Apr 2026 - 30 Sep 2026',
      extraDocKinds: ['salary-slip', 'itr-summary'],
      statement: summary,
      application: {
        applicantName: 'Meera Sample',
        applicantId: 'DEMO-APP-002',
        employerOrBusiness: 'Northbridge Demo Tech Pvt Ltd',
        employmentType: 'salaried',
        declaredMonthlyIncome: 120000,
        declaredMonthlyObligations: 18000,
        requestedAmount: 800000,
        tenureMonths: 48,
      },
      salarySlip: {
        employeeName: 'Meera Sample',
        employerName: 'Northbridge Demo Tech Pvt Ltd',
        monthLabel: 'September 2026',
        grossPay: 132000,
        deductions: 12000,
        netPay: 120000,
      },
      bureauSummary: {
        historyMonths: 36,
        activeLoansCount: 1,
        totalReportedMonthlyEmi: 18000,
        bouncesLast6Months: 0,
        enquiriesLast6Months: 2,
      },
      itrSummary: {
        assessmentYear: 'AY 2026-27',
        referenceId: 'SAMPLE-ITR-2026-002',
        annualGrossIncome: 780000,
        monthlyEquivalentIncome: 65000,
      },
      integrityFindings: [],
      metadataOverride: null,
    }
  })()

  // ---------------------------------------------------------------------------
  // 3. edited-statement
  // ---------------------------------------------------------------------------
  const p3 = (() => {
    const rng = createRng(303)
    const salaries = [74880, 75120, 74960, 75240, 74910, 75180]
    const salaryDays = [2, 1, 2, 1, 3, 2]
    const events = []
    for (let mIdx = 0; mIdx < 6; mIdx += 1) {
      const mo = monthsAprToSep[mIdx]
      const mkKey = (d, seq) =>
        `2026-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}-${String(seq).padStart(2, '0')}`
      events.push({
        sortKey: mkKey(salaryDays[mIdx], 1),
        monthIdx: mIdx,
        date: formatDate(2026, mo, salaryDays[mIdx]),
        narration: 'NEFT SALARY GREENLEAF DEMO RETAIL',
        credit: salaries[mIdx],
        debit: 0,
      })
      events.push({
        sortKey: mkKey(5, 2),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 5),
        narration: 'NACH EMI DEMO PERSONAL CREDIT',
        debit: 14000,
        credit: 0,
      })
      const baseSpend = [
        [7, 'IMPS RENT EXAMPLE COURTYARD', 16500],
        [9, 'UPI MOCK GROCERY MART', 2200 + Math.floor(rng() * 1000)],
        [12, 'UPI DEMO UTILITIES CORP', 1650 + Math.floor(rng() * 600)],
        [15, 'ATM WITHDRAWAL SAMPLE LANE', 3500],
        [18, 'UPI COLLECTION CLIENT SETTLEMENT', 8500, true], // Jun index (mIdx===2) -> row 36!
        [20, 'POS SAMPLE RETAIL HUB', 2800 + Math.floor(rng() * 1100)],
        [22, 'UPI DEMO PHARMACY CENTRE', 740 + Math.floor(rng() * 500)],
        [24, 'UPI SYNTHETIC TELECOM NET', 899],
        [26, 'NEFT DEMO SAVINGS SWEEP', 6000],
        [28, 'UPI EXAMPLE BAZAAR', 1950 + Math.floor(rng() * 900)],
      ]
      baseSpend.forEach(([day, narration, amt, isCreditCandidate], idx) => {
        if (isCreditCandidate) {
          events.push({
            sortKey: mkKey(day, idx + 3),
            monthIdx: mIdx,
            date: formatDate(2026, mo, day),
            narration: mIdx === 2 ? 'NEFT CLIENT RETAINER RECEIPT' : 'UPI SAMPLE STORE PURCHASE',
            debit: mIdx === 2 ? 0 : 1450 + Math.floor(rng() * 700),
            credit: mIdx === 2 ? 8500 : 0,
            isEditTarget: mIdx === 2,
          })
        } else {
          events.push({
            sortKey: mkKey(day, idx + 3),
            monthIdx: mIdx,
            date: formatDate(2026, mo, day),
            narration,
            debit: amt,
            credit: 0,
          })
        }
      })
    }

    const ordered = [...events].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    let running = 68500
    let totalCredits = 0
    let totalDebits = 0
    const transactions = []
    const lastByMonth = new Map()
    let editedRowNumber = -1

    ordered.forEach((ev, idx) => {
      const debit = ev.debit ?? 0
      let credit = ev.credit ?? 0
      running = running - debit + credit

      if (ev.isEditTarget) {
        editedRowNumber = idx + 1
        // Tamper both the transaction amount (+50,000) and its printed balance (+60,000, creating INR 10,000 arithmetic break at this exact row!)
        credit = 58500
        const tamperedRowBalance = running + 60000
        totalCredits += credit
        totalDebits += debit
        transactions.push({
          rowNumber: editedRowNumber,
          date: ev.date,
          narration: ev.narration,
          debit,
          credit,
          balance: tamperedRowBalance,
        })
        lastByMonth.set(ev.monthIdx, tamperedRowBalance)
        // Subsequent rows continue from true unedited running balance OR break sequentially:
        // keeping `running` un-inflated breaks both editedRowNumber (expected truePrev+58500 vs printed truePrev+68500) AND summary closing.
        return
      }

      totalCredits += credit
      totalDebits += debit
      transactions.push({
        rowNumber: idx + 1,
        date: ev.date,
        narration: ev.narration,
        debit,
        credit,
        balance: running,
      })
      lastByMonth.set(ev.monthIdx, running)
    })

    const monthEndBalances = []
    for (let m = 0; m < 6; m += 1) {
      monthEndBalances.push({
        month: monthNames[m],
        balance: lastByMonth.get(m) ?? 68500,
      })
    }

    return {
      id: 'edited-statement',
      scenario: 'underwriting',
      title: 'Edited Statement (Tampered Row & PDF)',
      persona: 'Rohan Demo · Salaried Executive',
      summary:
        'A bank statement where one credit row and its printed balance were altered post-export, breaking running-balance arithmetic alongside PDF metadata and font anomalies.',
      tests: 'A simple edit to a statement.',
      accountNumber: 'SAMPLE-0003',
      periodLabel: '01 Apr 2026 - 30 Sep 2026',
      extraDocKinds: ['salary-slip'],
      statement: {
        openingBalance: 68500,
        closingBalance: running,
        totalCredits,
        totalDebits,
        transactionCount: transactions.length,
        monthEndBalances,
        transactions,
      },
      editedRowNumber,
      application: {
        applicantName: 'Rohan Demo',
        applicantId: 'DEMO-APP-003',
        employerOrBusiness: 'Greenleaf Demo Retail Pvt Ltd',
        employmentType: 'salaried',
        declaredMonthlyIncome: 75000,
        declaredMonthlyObligations: 14000,
        requestedAmount: 500000,
        tenureMonths: 36,
      },
      salarySlip: {
        employeeName: 'Rohan Demo',
        employerName: 'Greenleaf Demo Retail Pvt Ltd',
        monthLabel: 'September 2026',
        grossPay: 83200,
        deductions: 8200,
        netPay: 75000,
      },
      bureauSummary: {
        historyMonths: 30,
        activeLoansCount: 1,
        totalReportedMonthlyEmi: 14000,
        bouncesLast6Months: 0,
        enquiriesLast6Months: 2,
      },
      metadataOverride: {
        creationDate: FIXED_CREATED_AT,
        modificationDate: EDITED_MODIFIED_AT,
        producer: EDITED_PRODUCER,
        editedPageIndex: 1, // Page 2 (0-based)
        editedRowNumber,
      },
      integrityFindings: [
        {
          id: 'mod-after-create',
          severity: 'high',
          label: 'Modification timestamp mismatch',
          detail: `PDF ModificationDate (${EDITED_MODIFIED_AT.toISOString()}) is 56h 42m later than CreationDate (${FIXED_CREATED_AT.toISOString()}).`,
        },
        {
          id: 'producer-mismatch',
          severity: 'high',
          label: 'Page producer string differs',
          detail: `Page 2 metadata producer ("${EDITED_PRODUCER}") differs from unedited statement pages ("${STANDARD_PRODUCER}").`,
        },
        {
          id: 'mixed-font-cells',
          severity: 'high',
          label: 'Secondary font embedded on edited cells',
          detail: `3 cells on Row ${editedRowNumber} (Date, Credit, Balance) use TimesRomanBold instead of the statement table font (Helvetica).`,
        },
      ],
    }
  })()

  // ---------------------------------------------------------------------------
  // 4. hidden-obligations
  // ---------------------------------------------------------------------------
  const p4 = (() => {
    const rng = createRng(404)
    const salaries = [67850, 68150, 67920, 68240, 67980, 68110]
    const events = []
    for (let mIdx = 0; mIdx < 6; mIdx += 1) {
      const mo = monthsAprToSep[mIdx]
      const mkKey = (d, seq) =>
        `2026-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}-${String(seq).padStart(2, '0')}`
      events.push({
        sortKey: mkKey(2, 1),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 2),
        narration: 'NEFT SALARY BLUEWAVE DEMO LOGISTICS',
        credit: salaries[mIdx],
        debit: 0,
      })
      events.push({
        sortKey: mkKey(5, 2),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 5),
        narration: 'NACH EMI SAMPLE AUTO FIN',
        debit: 8000,
        credit: 0,
      })
      events.push({
        sortKey: mkKey(7, 3),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 7),
        narration: 'NACH EMI DEMO CONSUMER LOAN',
        debit: 9000,
        credit: 0,
      })
      events.push({
        sortKey: mkKey(10, 4),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 10),
        narration: 'EMI ACH CRESTLINE SYNTHETIC FIN',
        debit: 5500,
        credit: 0,
      })
      if (mIdx === 1 || mIdx === 3 || mIdx === 4) {
        events.push({
          sortKey: mkKey(11, 5),
          monthIdx: mIdx,
          date: formatDate(2026, mo, 11),
          narration: 'NACH RETURN CHARGE INSUFFICIENT FUNDS BOUNCE',
          debit: 590,
          credit: 0,
        })
      }
      const expenses = [
        [12, 'IMPS RENT SAMPLE RESIDENCY', 17500],
        [14, 'UPI MOCK GROCERY DEPOT', 3900 + Math.floor(rng() * 600)],
        [17, 'ATM WITHDRAWAL SAMPLE POINT', 6000],
        [20, 'UPI DEMO UTILITY GRID', 2200 + Math.floor(rng() * 500)],
        [23, 'POS CARD EXAMPLE RETAIL', 5400 + Math.floor(rng() * 1200)],
        [25, 'UPI SYNTHETIC TRANSIT CARD', 2600 + Math.floor(rng() * 500)],
        [27, 'UPI DEMO GENERAL STORES', 4800 + Math.floor(rng() * 800)],
        [29, 'UPI EXAMPLE MART SPEND', 2200 + Math.floor(rng() * 600)],
      ]
      expenses.forEach(([day, narration, amt], idx) => {
        events.push({
          sortKey: mkKey(day, idx + 6),
          monthIdx: mIdx,
          date: formatDate(2026, mo, day),
          narration,
          debit: amt,
          credit: 0,
        })
      })
    }
    const summary = buildStatementFromEvents(12800, events)
    return {
      id: 'hidden-obligations',
      scenario: 'underwriting',
      title: 'Hidden Obligations & Stretched FOIR',
      persona: 'Priya Sample · Salaried Coordinator',
      summary:
        'Declared obligations omit two recurring NACH/EMI debits, three bounce return charges appear, month-end balances dip near INR 1,000, and requested FOIR breaches policy.',
      tests: 'Undisclosed liabilities and stretched affordability.',
      accountNumber: 'SAMPLE-0004',
      periodLabel: '01 Apr 2026 - 30 Sep 2026',
      extraDocKinds: ['salary-slip'],
      statement: summary,
      application: {
        applicantName: 'Priya Sample',
        applicantId: 'DEMO-APP-004',
        employerOrBusiness: 'Bluewave Demo Logistics Pvt Ltd',
        employmentType: 'salaried',
        declaredMonthlyIncome: 68000,
        declaredMonthlyObligations: 8000,
        requestedAmount: 750000,
        tenureMonths: 36,
      },
      salarySlip: {
        employeeName: 'Priya Sample',
        employerName: 'Bluewave Demo Logistics Pvt Ltd',
        monthLabel: 'September 2026',
        grossPay: 75400,
        deductions: 7400,
        netPay: 68000,
      },
      bureauSummary: {
        historyMonths: 28,
        activeLoansCount: 3,
        totalReportedMonthlyEmi: 22500,
        bouncesLast6Months: 3,
        enquiriesLast6Months: 5,
      },
      integrityFindings: [],
      metadataOverride: null,
    }
  })()

  // ---------------------------------------------------------------------------
  // 5. thin-file-self-employed
  // ---------------------------------------------------------------------------
  const p5 = (() => {
    const rng = createRng(505)
    // Highly variable business credits across Apr-Sep + high cash deposit share (~38%)
    const monthlyBusinessDigital = [18000, 56000, 26000, 68000, 21000, 51000]
    const monthlyCashDeposits = [12000, 34000, 15000, 42000, 14000, 33000]
    const events = []
    for (let mIdx = 0; mIdx < 6; mIdx += 1) {
      const mo = monthsAprToSep[mIdx]
      const mkKey = (d, seq) =>
        `2026-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}-${String(seq).padStart(2, '0')}`
      events.push({
        sortKey: mkKey(3, 1),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 3),
        narration: 'NEFT INVOICE SETTLEMENT DEMO TRADERS',
        credit: Math.round(monthlyBusinessDigital[mIdx] * 0.6),
        debit: 0,
      })
      events.push({
        sortKey: mkKey(9, 2),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 9),
        narration: 'CASH DEPOSIT COUNTER SAMPLE BRANCH',
        credit: monthlyCashDeposits[mIdx],
        debit: 0,
      })
      events.push({
        sortKey: mkKey(15, 3),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 15),
        narration: 'IMPS CLIENT RECEIPT MOCK BUYERS',
        credit: Math.round(monthlyBusinessDigital[mIdx] * 0.4),
        debit: 0,
      })
      events.push({
        sortKey: mkKey(6, 4),
        monthIdx: mIdx,
        date: formatDate(2026, mo, 6),
        narration: 'NACH EMI DEMO EQUIPMENT FIN',
        debit: 6000,
        credit: 0,
      })
      const outflows = [
        [
          7,
          'NEFT SUPPLIER SYNTHETIC MATERIALS',
          Math.round((monthlyBusinessDigital[mIdx] + monthlyCashDeposits[mIdx]) * 0.42),
        ],
        [11, 'UPI SHOP RENT EXAMPLE COMPLEX', 12000],
        [14, 'UPI UTILITY DEMO WORKSHOP POWER', 3100 + Math.floor(rng() * 800)],
        [18, 'ATM WITHDRAWAL SAMPLE MARKET', 4500],
        [20, 'UPI TRANSPORT MOCK CARRIERS', 3400 + Math.floor(rng() * 900)],
        [23, 'POS PACKAGING SAMPLE SUPPLIES', 2200 + Math.floor(rng() * 900)],
        [26, 'UPI HOUSEHOLD DEMO GROCERIES', 4100 + Math.floor(rng() * 1100)],
        [28, 'BANK SERVICE CHARGE SMS FEE', 118],
      ]
      outflows.forEach(([day, narration, amt], idx) => {
        events.push({
          sortKey: mkKey(day, idx + 5),
          monthIdx: mIdx,
          date: formatDate(2026, mo, day),
          narration,
          debit: amt,
          credit: 0,
        })
      })
    }
    const summary = buildStatementFromEvents(42000, events)
    // Total bank credits = sum(240k digital + 150k cash) = INR 390,000; GST declared 6m turnover INR 515,000 (~24% gap)
    return {
      id: 'thin-file-self-employed',
      scenario: 'underwriting',
      title: 'Thin-File Self-Employed',
      persona: 'Vikram Demo · Proprietor, Craft Supplies',
      summary:
        'Self-employed proprietor with irregular monthly receipts, high counter cash-deposit share, short 8-month bureau history, and moderate GST turnover gap.',
      tests: 'Irregular income and unreconciled turnover.',
      accountNumber: 'SAMPLE-0005',
      periodLabel: '01 Apr 2026 - 30 Sep 2026',
      extraDocKinds: ['gst-summary'],
      statement: summary,
      application: {
        applicantName: 'Vikram Demo',
        applicantId: 'DEMO-APP-005',
        employerOrBusiness: 'Demo Craft Supplies Trading',
        employmentType: 'self-employed',
        declaredMonthlyIncome: 65000,
        declaredMonthlyObligations: 6000,
        requestedAmount: 400000,
        tenureMonths: 36,
      },
      bureauSummary: {
        historyMonths: 8,
        activeLoansCount: 1,
        totalReportedMonthlyEmi: 6000,
        bouncesLast6Months: 0,
        enquiriesLast6Months: 2,
      },
      gstSummary: {
        referenceId: 'SAMPLE-GST-2026-005',
        periodLabel: 'Apr 2026 - Sep 2026',
        declaredSixMonthTurnover: 515000,
      },
      integrityFindings: [],
      metadataOverride: null,
    }
  })()

  return [p1, p2, p3, p4, p5]
}

function drawWatermarkAndFooter(page, fontBold, fontRegular, pageIndex, totalPages) {
  const { width, height } = page.getSize()
  page.drawText(WATERMARK_TEXT, {
    x: 115,
    y: height * 0.36,
    size: 40,
    font: fontBold,
    color: rgb(0.75, 0.22, 0.18),
    opacity: 0.14,
    rotate: degrees(35),
  })

  page.drawLine({
    start: { x: 40, y: 38 },
    end: { x: width - 40, y: 38 },
    thickness: 0.5,
    color: rgb(0.78, 0.76, 0.72),
  })
  page.drawText(FOOTER_TEXT, {
    x: 40,
    y: 24,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  })
  page.drawText(`Page ${pageIndex + 1} of ${totalPages}`, {
    x: width - 92,
    y: 24,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  })
}

async function generateBankStatementPdf(pack) {
  const pdfDoc = await PDFDocument.create()
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier)
  const fontSecond = pack.metadataOverride
    ? await pdfDoc.embedFont(StandardFonts.TimesRomanBold)
    : null

  const title = `SAMPLE Bank Statement - ${pack.id}`
  const modDate = pack.metadataOverride?.modificationDate ?? FIXED_CREATED_AT
  const docProducer = pack.metadataOverride?.producer ?? STANDARD_PRODUCER

  pdfDoc.setTitle(title)
  pdfDoc.setAuthor('Avoid Concept Demo Generator')
  pdfDoc.setSubject('Synthetic NBFC Underwriting Sample Statement')
  pdfDoc.setCreator(STANDARD_CREATOR)
  pdfDoc.setProducer(docProducer)
  pdfDoc.setCreationDate(FIXED_CREATED_AT)
  pdfDoc.setModificationDate(modDate)

  const txList = pack.statement.transactions
  const rowsPage1 = txList.slice(0, 22)
  const rowsOtherPages = []
  for (let i = 22; i < txList.length; i += 28) {
    rowsOtherPages.push(txList.slice(i, i + 28))
  }
  const pageChunks = [rowsPage1, ...rowsOtherPages]
  const totalPages = pageChunks.length

  const pages = pageChunks.map((rows, pageIdx) => {
    const page = pdfDoc.addPage([595.28, 841.89])
    const { width, height } = page.getSize()
    let y = height - 44

    // Header band (obviously fictional Sample Bank layout)
    page.drawRectangle({
      x: 40,
      y: y - 42,
      width: width - 80,
      height: 52,
      color: rgb(0.95, 0.94, 0.91),
      borderColor: rgb(0.75, 0.72, 0.68),
      borderWidth: 0.75,
    })
    page.drawText('SAMPLE BANK (SYNTHETIC STATEMENT)', {
      x: 52,
      y: y - 10,
      size: 13,
      font: fontBold,
      color: rgb(0.08, 0.09, 0.12),
    })
    page.drawText(
      `Account: ${pack.accountNumber}  |  IFSC: SMPL0000001  |  Holder: ${pack.application.applicantName}`,
      {
        x: 52,
        y: y - 27,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.25, 0.25, 0.28),
      },
    )
    page.drawText(`Period: ${pack.periodLabel}`, {
      x: width - 178,
      y: y - 10,
      size: 8.5,
      font: fontBold,
      color: rgb(0.2, 0.2, 0.24),
    })
    y -= 56

    // Summary box on page 1
    if (pageIdx === 0) {
      page.drawRectangle({
        x: 40,
        y: y - 54,
        width: width - 80,
        height: 50,
        color: rgb(0.98, 0.98, 0.96),
        borderColor: rgb(0.78, 0.76, 0.72),
        borderWidth: 0.6,
      })
      const sumCols = [
        ['OPENING BALANCE', formatInr(pack.statement.openingBalance)],
        ['TOTAL CREDITS', formatInr(pack.statement.totalCredits)],
        ['TOTAL DEBITS', formatInr(pack.statement.totalDebits)],
        ['CLOSING BALANCE', formatInr(pack.statement.closingBalance)],
        ['TRANSACTIONS', String(pack.statement.transactionCount)],
      ]
      sumCols.forEach(([lbl, val], idx) => {
        const cx = 50 + idx * 102
        page.drawText(lbl, {
          x: cx,
          y: y - 20,
          size: 7,
          font: fontBold,
          color: rgb(0.42, 0.41, 0.39),
        })
        page.drawText(val, {
          x: cx,
          y: y - 36,
          size: 8.5,
          font: fontMono,
          color: rgb(0.08, 0.08, 0.1),
        })
      })
      y -= 72
    } else {
      y -= 8
    }

    // Table header
    page.drawRectangle({
      x: 40,
      y: y - 16,
      width: width - 80,
      height: 18,
      color: rgb(0.11, 0.12, 0.16),
    })
    const colX = {
      row: 46,
      date: 72,
      narration: 142,
      debit: 356,
      credit: 428,
      balance: 498,
    }
    const hdrOpts = { size: 7.5, font: fontBold, color: rgb(0.96, 0.95, 0.92), y: y - 11 }
    page.drawText('NO.', { ...hdrOpts, x: colX.row })
    page.drawText('DATE', { ...hdrOpts, x: colX.date })
    page.drawText('NARRATION', { ...hdrOpts, x: colX.narration })
    page.drawText('DEBIT', { ...hdrOpts, x: colX.debit })
    page.drawText('CREDIT', { ...hdrOpts, x: colX.credit })
    page.drawText('BALANCE', { ...hdrOpts, x: colX.balance })
    y -= 28

    rows.forEach((tx, rowIdx) => {
      if (rowIdx % 2 === 1) {
        page.drawRectangle({
          x: 40,
          y: y - 4,
          width: width - 80,
          height: 18,
          color: rgb(0.96, 0.95, 0.93),
        })
      }

      const isEditedRow =
        Boolean(pack.metadataOverride) && tx.rowNumber === pack.metadataOverride.editedRowNumber

      // Normal table cells use Helvetica; 3 cells on the edited row use TimesRomanBold
      const cellDateFont = isEditedRow && fontSecond ? fontSecond : fontRegular
      const cellCreditFont = isEditedRow && fontSecond ? fontSecond : fontRegular
      const cellBalanceFont = isEditedRow && fontSecond ? fontSecond : fontRegular

      page.drawText(String(tx.rowNumber), {
        x: colX.row,
        y,
        size: 7.5,
        font: fontMono,
        color: rgb(0.35, 0.35, 0.38),
      })
      page.drawText(tx.date, {
        x: colX.date,
        y,
        size: 7.5,
        font: cellDateFont,
        color: rgb(0.08, 0.08, 0.1),
      })
      page.drawText(tx.narration.slice(0, 38), {
        x: colX.narration,
        y,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.08, 0.08, 0.1),
      })
      page.drawText(tx.debit > 0 ? formatInr(tx.debit) : '-', {
        x: colX.debit,
        y,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.15, 0.15, 0.18),
      })
      page.drawText(tx.credit > 0 ? formatInr(tx.credit) : '-', {
        x: colX.credit,
        y,
        size: 7.5,
        font: cellCreditFont,
        color: rgb(0.08, 0.08, 0.1),
      })
      page.drawText(formatInr(tx.balance), {
        x: colX.balance,
        y,
        size: 7.5,
        font: cellBalanceFont,
        color: rgb(0.08, 0.08, 0.1),
      })
      y -= 20
    })

    const pageProducer =
      pack.metadataOverride && pageIdx === pack.metadataOverride.editedPageIndex
        ? pack.metadataOverride.producer
        : STANDARD_PRODUCER

    attachPageXmpMetadata(pdfDoc, page, {
      producer: pageProducer,
      creator: STANDARD_CREATOR,
      createDateIso: FIXED_CREATED_AT.toISOString(),
      modDateIso: modDate.toISOString(),
      title,
    })

    drawWatermarkAndFooter(page, fontBold, fontRegular, pageIdx, totalPages)
    return pageProducer
  })

  const bytes = await pdfDoc.save({ useObjectStreams: false })
  return {
    bytes,
    pdfMetadata: {
      title,
      producer: docProducer,
      pageProducers: pages,
      creationDate: FIXED_CREATED_AT.toISOString(),
      modificationDate: modDate.toISOString(),
      fontsUsed: fontSecond
        ? ['Helvetica', 'Helvetica-Bold', 'Courier', 'Times-Bold']
        : ['Helvetica', 'Helvetica-Bold', 'Courier'],
      secondFontCells: pack.metadataOverride
        ? [
            {
              rowNumber: pack.metadataOverride.editedRowNumber,
              columns: ['date', 'credit', 'balance'],
              font: 'Times-Bold',
            },
          ]
        : [],
      pageCount: totalPages,
    },
  }
}

async function generateSummarySheetPdf({ packId, docTypeTitle, fields }) {
  const pdfDoc = await PDFDocument.create()
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier)

  const title = `SAMPLE ${docTypeTitle} - ${packId}`
  pdfDoc.setTitle(title)
  pdfDoc.setAuthor('Avoid Concept Demo Generator')
  pdfDoc.setSubject('Synthetic NBFC Underwriting Document')
  pdfDoc.setCreator(STANDARD_CREATOR)
  pdfDoc.setProducer(STANDARD_PRODUCER)
  pdfDoc.setCreationDate(FIXED_CREATED_AT)
  pdfDoc.setModificationDate(FIXED_CREATED_AT)

  const page = pdfDoc.addPage([595.28, 841.89])
  const { width, height } = page.getSize()
  let y = height - 54

  page.drawRectangle({
    x: 40,
    y: y - 40,
    width: width - 80,
    height: 48,
    color: rgb(0.95, 0.94, 0.91),
    borderColor: rgb(0.75, 0.72, 0.68),
    borderWidth: 0.75,
  })
  page.drawText(`SAMPLE DOCUMENT: ${docTypeTitle.toUpperCase()}`, {
    x: 54,
    y: y - 12,
    size: 13,
    font: fontBold,
    color: rgb(0.08, 0.09, 0.12),
  })
  page.drawText(`Pack: ${packId}  |  Fictional test artifact for Avoid underwriting simulation`, {
    x: 54,
    y: y - 28,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.32, 0.31, 0.3),
  })

  y -= 76
  fields.forEach(([label, value], idx) => {
    if (idx % 2 === 0) {
      page.drawRectangle({
        x: 40,
        y: y - 6,
        width: width - 80,
        height: 24,
        color: rgb(0.97, 0.96, 0.94),
      })
    }
    page.drawText(label, {
      x: 52,
      y: y + 2,
      size: 9.5,
      font: fontBold,
      color: rgb(0.28, 0.27, 0.25),
    })
    page.drawText(String(value), {
      x: 270,
      y: y + 2,
      size: 9.5,
      font: fontMono,
      color: rgb(0.08, 0.08, 0.1),
    })
    y -= 28
  })

  drawWatermarkAndFooter(page, fontBold, fontRegular, 0, 1)
  return await pdfDoc.save({ useObjectStreams: false })
}

async function main() {
  const datasets = buildPackDatasets()
  await fs.mkdir(OUTPUT_DIR, { recursive: true })

  // Remove stale pack folders if any exist, preserve .gitkeep if desired
  const existingEntries = await fs.readdir(OUTPUT_DIR, { withFileTypes: true })
  for (const entry of existingEntries) {
    if (entry.isDirectory()) {
      await fs.rm(path.join(OUTPUT_DIR, entry.name), { recursive: true, force: true })
    }
  }

  const manifestPacks = []

  for (const pack of datasets) {
    const packDir = path.join(OUTPUT_DIR, pack.id)
    await fs.mkdir(packDir, { recursive: true })

    const files = []

    const addPdfFile = async (filename, kind, bytes) => {
      const filePath = path.join(packDir, filename)
      await fs.writeFile(filePath, bytes)
      files.push({
        name: filename,
        kind,
        path: `/test-docs/${pack.id}/${filename}`,
        sha256: sha256Hex(bytes),
        bytes: bytes.byteLength,
      })
    }

    // 1. Bank statement PDF
    const stmt = await generateBankStatementPdf(pack)
    await addPdfFile(`${pack.id}-bank-statement.pdf`, 'bank-statement', stmt.bytes)

    // 2. Loan Application Form PDF
    const appBytes = await generateSummarySheetPdf({
      packId: pack.id,
      docTypeTitle: 'Loan Application Form',
      fields: [
        ['Applicant Name', pack.application.applicantName],
        ['Synthetic Applicant ID', pack.application.applicantId],
        ['Employment Type', pack.application.employmentType],
        [
          pack.application.employmentType === 'salaried'
            ? 'Declared Employer'
            : 'Declared Business',
          pack.application.employerOrBusiness,
        ],
        ['Declared Monthly Income', formatInr(pack.application.declaredMonthlyIncome)],
        ['Declared Monthly Obligations', formatInr(pack.application.declaredMonthlyObligations)],
        ['Requested Loan Amount', formatInr(pack.application.requestedAmount)],
        ['Requested Tenure', `${pack.application.tenureMonths} months`],
        ['Account Number', pack.accountNumber],
      ],
    })
    await addPdfFile(`${pack.id}-loan-application.pdf`, 'application-form', appBytes)

    // 3. Bureau Summary PDF
    const bureauBytes = await generateSummarySheetPdf({
      packId: pack.id,
      docTypeTitle: 'Synthetic Bureau Summary',
      fields: [
        ['Subject Name', pack.application.applicantName],
        ['Synthetic Applicant ID', pack.application.applicantId],
        ['Credit History Age', `${pack.bureauSummary.historyMonths} months`],
        ['Active Loan Tradelines', String(pack.bureauSummary.activeLoansCount)],
        ['Reported Monthly Obligations', formatInr(pack.bureauSummary.totalReportedMonthlyEmi)],
        ['Bounces (Last 6 Months)', String(pack.bureauSummary.bouncesLast6Months)],
        ['Hard Enquiries (6 Months)', String(pack.bureauSummary.enquiriesLast6Months)],
      ],
    })
    await addPdfFile(`${pack.id}-bureau-summary.pdf`, 'bureau-summary', bureauBytes)

    // 4. Optional pack-specific PDFs
    if (pack.salarySlip) {
      const slipBytes = await generateSummarySheetPdf({
        packId: pack.id,
        docTypeTitle: 'Salary Slip',
        fields: [
          ['Employee Name', pack.salarySlip.employeeName],
          ['Employer Name', pack.salarySlip.employerName],
          ['Pay Period', pack.salarySlip.monthLabel],
          ['Gross Monthly Pay', formatInr(pack.salarySlip.grossPay)],
          ['Standard Deductions', formatInr(pack.salarySlip.deductions)],
          ['Net Monthly Pay', formatInr(pack.salarySlip.netPay)],
        ],
      })
      await addPdfFile(`${pack.id}-salary-slip.pdf`, 'salary-slip', slipBytes)
    }

    if (pack.itrSummary) {
      const itrBytes = await generateSummarySheetPdf({
        packId: pack.id,
        docTypeTitle: 'ITR Income Summary',
        fields: [
          ['Assessee Name', pack.application.applicantName],
          ['Sample Reference', pack.itrSummary.referenceId],
          ['Assessment Year', pack.itrSummary.assessmentYear],
          ['Annual Gross Total Income', formatInr(pack.itrSummary.annualGrossIncome)],
          ['Implied Monthly Income', formatInr(pack.itrSummary.monthlyEquivalentIncome)],
        ],
      })
      await addPdfFile(`${pack.id}-itr-summary.pdf`, 'itr-summary', itrBytes)
    }

    if (pack.gstSummary) {
      const gstBytes = await generateSummarySheetPdf({
        packId: pack.id,
        docTypeTitle: 'GST Turnover Summary',
        fields: [
          ['Trade Name', pack.application.employerOrBusiness],
          ['Proprietor', pack.application.applicantName],
          ['Sample GST Ref', pack.gstSummary.referenceId],
          ['Filing Period', pack.gstSummary.periodLabel],
          ['Declared 6-Month Turnover', formatInr(pack.gstSummary.declaredSixMonthTurnover)],
        ],
      })
      await addPdfFile(`${pack.id}-gst-summary.pdf`, 'gst-summary', gstBytes)
    }

    // Extraction record JSON (internal scenario read; NOT listed in files[])
    const extractionRecord = {
      version: 1,
      packId: pack.id,
      persona: pack.persona,
      accountNumber: pack.accountNumber,
      periodLabel: pack.periodLabel,
      statementSummary: {
        openingBalance: pack.statement.openingBalance,
        closingBalance: pack.statement.closingBalance,
        totalCredits: pack.statement.totalCredits,
        totalDebits: pack.statement.totalDebits,
        transactionCount: pack.statement.transactionCount,
        monthEndBalances: pack.statement.monthEndBalances,
      },
      transactions: pack.statement.transactions,
      application: pack.application,
      ...(pack.salarySlip ? { salarySlip: pack.salarySlip } : {}),
      ...(pack.bureauSummary ? { bureauSummary: pack.bureauSummary } : {}),
      ...(pack.itrSummary ? { itrSummary: pack.itrSummary } : {}),
      ...(pack.gstSummary ? { gstSummary: pack.gstSummary } : {}),
      pdfMetadata: stmt.pdfMetadata,
      integrityFindings: pack.integrityFindings,
    }

    const recordJson = `${JSON.stringify(extractionRecord, null, 2)}\n`
    const recordBytes = Buffer.from(recordJson, 'utf8')
    await fs.writeFile(path.join(packDir, 'extraction-record.json'), recordBytes)

    manifestPacks.push({
      id: pack.id,
      scenario: pack.scenario,
      title: pack.title,
      persona: pack.persona,
      summary: pack.summary,
      tests: pack.tests,
      files,
      extractionRecord: {
        path: `/test-docs/${pack.id}/extraction-record.json`,
        sha256: sha256Hex(recordBytes),
        bytes: recordBytes.byteLength,
      },
    })
  }

  const compliancePacks = await generateCompliancePacks(OUTPUT_DIR)
  manifestPacks.push(...compliancePacks)

  const manifest = {
    version: 1,
    packs: manifestPacks,
  }
  await fs.writeFile(
    path.join(OUTPUT_DIR, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )

  console.log(
    `Generated ${manifestPacks.length} packs in public/test-docs/ (5 underwriting + ${compliancePacks.length} compliance).`,
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
