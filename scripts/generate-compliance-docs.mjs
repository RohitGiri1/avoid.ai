import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

const FIXED_DOC_DATE = new Date('2026-10-15T10:00:00.000Z')
const REGULATORY_PRODUCER = 'Sample Regulatory Registry Builder 1.0'
const POLICY_PRODUCER = 'Sample Finance Internal Control Core 1.0'
const WATERMARK_TEXT = 'FICTIONAL SAMPLE \u2013 NOT A REAL REGULATORY DOCUMENT'
const FOOTER_TEXT = 'Fictional document generated for the Avoid concept demo. Not legal advice.'
const ISSUING_BODY = 'Sample Regulatory Authority (fictional)'
const COMPANY_NAME = 'Sample Finance Co (fictional)'

function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function formatRequirementLine(req) {
  switch (req.kind) {
    case 'max-years':
      return `Maximum ${req.value} year(s)`
    case 'min-years':
      return `Minimum ${req.value} year(s)`
    case 'max-hours':
      return `Maximum ${req.value} hour(s)`
    case 'max-days':
      return `Maximum ${req.value} day(s)`
    case 'exists':
      return 'Mandatory documented control / register'
    default:
      return 'Documented control'
  }
}

function wrapLines(text, maxChars = 84) {
  const words = text.split(/\s+/)
  const lines = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawComplianceWatermarkAndFooter(page, fontBold, fontRegular, pageIndex, totalPages) {
  const { width, height } = page.getSize()
  page.drawText('FICTIONAL SAMPLE', {
    x: 130,
    y: height * 0.44,
    size: 32,
    font: fontBold,
    color: rgb(0.75, 0.22, 0.18),
    opacity: 0.12,
    rotate: degrees(32),
  })
  page.drawText(WATERMARK_TEXT, {
    x: 68,
    y: height * 0.36,
    size: 16,
    font: fontBold,
    color: rgb(0.75, 0.22, 0.18),
    opacity: 0.14,
    rotate: degrees(32),
  })

  page.drawLine({
    start: { x: 42, y: 38 },
    end: { x: width - 42, y: 38 },
    thickness: 0.5,
    color: rgb(0.78, 0.76, 0.72),
  })
  page.drawText(FOOTER_TEXT, {
    x: 42,
    y: 24,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.38, 0.38, 0.38),
  })
  page.drawText(`Page ${pageIndex + 1} of ${totalPages}`, {
    x: width - 92,
    y: 24,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.38, 0.38, 0.38),
  })
}

async function renderRegulatoryPdf({
  packId,
  docTitle,
  headerBadge,
  metaLines,
  clauses,
  producer,
}) {
  const pdfDoc = await PDFDocument.create()
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier)

  const title = `SAMPLE ${docTitle} - ${packId}`
  pdfDoc.setTitle(title)
  pdfDoc.setAuthor(ISSUING_BODY)
  pdfDoc.setSubject('Fictional Concept Compliance Demo Artifact')
  pdfDoc.setCreator('Avoid Fictional Document Generator')
  pdfDoc.setProducer(producer)
  pdfDoc.setCreationDate(FIXED_DOC_DATE)
  pdfDoc.setModificationDate(FIXED_DOC_DATE)

  const pages = []
  let page = pdfDoc.addPage([595.28, 841.89])
  pages.push(page)
  const { width, height } = page.getSize()
  let y = height - 46

  // Header block
  page.drawRectangle({
    x: 42,
    y: y - 54,
    width: width - 84,
    height: 62,
    color: rgb(0.95, 0.94, 0.91),
    borderColor: rgb(0.75, 0.72, 0.68),
    borderWidth: 0.75,
  })
  page.drawText(headerBadge, {
    x: 54,
    y: y - 10,
    size: 8.5,
    font: fontBold,
    color: rgb(0.45, 0.25, 0.12),
  })
  page.drawText(docTitle, {
    x: 54,
    y: y - 28,
    size: 13,
    font: fontBold,
    color: rgb(0.08, 0.09, 0.12),
  })
  page.drawText(metaLines.join('  |  '), {
    x: 54,
    y: y - 44,
    size: 8,
    font: fontMono,
    color: rgb(0.25, 0.25, 0.28),
  })
  y -= 78

  for (const clause of clauses) {
    const bodyLines = wrapLines(clause.body, 86)
    const blockHeight = 28 + bodyLines.length * 13 + (clause.sublines?.length ?? 0) * 13
    if (y - blockHeight < 64) {
      page = pdfDoc.addPage([595.28, 841.89])
      pages.push(page)
      y = height - 54
    }

    page.drawText(clause.heading, {
      x: 44,
      y,
      size: 10.5,
      font: fontBold,
      color: rgb(0.08, 0.09, 0.12),
    })
    y -= 15

    for (const line of bodyLines) {
      page.drawText(line, {
        x: 44,
        y,
        size: 9.2,
        font: fontRegular,
        color: rgb(0.14, 0.14, 0.16),
      })
      y -= 13
    }

    if (clause.sublines) {
      for (const sub of clause.sublines) {
        page.drawText(sub, {
          x: 54,
          y,
          size: 8.2,
          font: fontMono,
          color: rgb(0.28, 0.27, 0.25),
        })
        y -= 13
      }
    }

    y -= 10
  }

  pages.forEach((p, idx) =>
    drawComplianceWatermarkAndFooter(p, fontBold, fontRegular, idx, pages.length),
  )
  return await pdfDoc.save({ useObjectStreams: false })
}

export function buildCompliancePackDatasets() {
  return [
    // -------------------------------------------------------------------------
    // Pack A: kyc-refresh
    // -------------------------------------------------------------------------
    {
      id: 'kyc-refresh',
      scenario: 'compliance',
      title: 'KYC Periodic Refresh & Retention',
      persona: 'Fictional Circular S-2026-101 vs Policy',
      summary:
        'Tests periodic high-risk customer re-verification intervals and verification log retention rules with Middle and Upper layer applicability.',
      tests: 'Weaker value and missing clause.',
      circularRef: 'FICTIONAL-CIRCULAR-S-2026-101',
      circularTitle: 'Fictional Framework on Customer Periodic KYC Refresh',
      policyTitle: 'Sample Finance Co Internal KYC Policy v2.1',
      policyVersion: 'v2.1 (Fictional)',
      obligations: [
        {
          id: 'ob-kyc-high-risk',
          clauseRef: 'Clause S-101.1',
          title: 'High-risk customer periodic KYC re-verification',
          summary:
            'Middle and Upper layer entities must re-verify high-risk customer KYC records within a maximum interval of 2 years. Base layer entities are encouraged but not mandated to follow the same cycle.',
          topic: 'high-risk-refresh',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'max-years', value: 2 },
          policyKey: 'highRiskRefreshYears',
          ownerFunction: 'Compliance',
          effectiveDate: '2026-09-01',
          graceDays: 60,
          whyItMatters:
            'Stale KYC records on higher-risk accounts increase exposure to impersonation and unmonitored risk shifts.',
        },
        {
          id: 'ob-kyc-log-retention',
          clauseRef: 'Clause S-101.2',
          title: 'Verification audit log retention period',
          summary:
            'Middle and Upper layer entities shall retain tamper-evident identity verification logs for a minimum period of 5 years after account activity cessation. Base layer entities are encouraged to maintain logs where practical.',
          topic: 'log-retention',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'min-years', value: 5 },
          policyKey: 'verificationLogRetentionYears',
          ownerFunction: 'Operations',
          effectiveDate: '2026-10-01',
          graceDays: 55,
          whyItMatters:
            'Missing retention minimums prevent reconstructive audits when customer disputes or enquiries arise later.',
        },
        {
          id: 'ob-kyc-std-refresh',
          clauseRef: 'Clause S-101.3',
          title: 'Standard-risk customer periodic update',
          summary:
            'All Base, Middle, and Upper layer entities must complete periodic updates for standard-risk borrowers within a maximum interval of 8 years.',
          topic: 'standard-refresh',
          appliesTo: ['Base', 'Middle', 'Upper'],
          requirement: { kind: 'max-years', value: 8 },
          policyKey: 'standardRefreshYears',
          ownerFunction: 'Operations',
          effectiveDate: '2026-09-01',
          graceDays: 90,
          whyItMatters:
            'Keeping baseline address and contact data current reduces unreachable-borrower servicing delays.',
        },
        {
          id: 'ob-kyc-doc-check',
          clauseRef: 'Clause S-101.4',
          title: 'Digital document authenticity verification before onboarding',
          summary:
            'All supervised layers (Base, Middle, Upper) must maintain an explicit pre-disbursal digital document authenticity check in internal SOPs.',
          topic: 'onboarding-check',
          appliesTo: ['Base', 'Middle', 'Upper'],
          requirement: { kind: 'exists' },
          policyKey: 'onboardingVerificationEnabled',
          ownerFunction: 'Compliance',
          effectiveDate: '2026-09-01',
          graceDays: 60,
          whyItMatters:
            'Pre-onboarding document checks catch synthetic identity artifacts before account activation.',
        },
      ],
      policySections: [
        {
          id: 'sec-kyc-1',
          title: 'Section 3.1: High-Risk KYC Refresh Schedule',
          topic: 'high-risk-refresh',
          text: 'Sample Finance Co re-verifies high-risk customer accounts every 4 years through branch or digital workflows.',
          values: { highRiskRefreshYears: 4 },
          fields: [
            {
              key: 'highRiskRefreshYears',
              label: 'High-risk re-verification interval (years)',
              valueType: 'number',
              unit: 'years',
              min: 1,
              max: 20,
            },
          ],
        },
        {
          id: 'sec-kyc-2',
          title: 'Section 3.2: Record Retention & Archival',
          topic: 'log-retention',
          text: 'Record retention timelines are left to team discretion; no minimum retention years clause is specified in this policy edition.',
          values: { verificationLogRetentionYears: null },
          fields: [
            {
              key: 'verificationLogRetentionYears',
              label: 'Verification log minimum retention (years)',
              valueType: 'number',
              unit: 'years',
              min: 1,
              max: 20,
            },
          ],
        },
        {
          id: 'sec-kyc-3',
          title: 'Section 3.3: Standard-Risk Update Cycle',
          topic: 'standard-refresh',
          text: 'Standard-risk customer profiles are scheduled for periodic refresh within 8 years of onboarding or prior update.',
          values: { standardRefreshYears: 8 },
          fields: [
            {
              key: 'standardRefreshYears',
              label: 'Standard-risk update interval (years)',
              valueType: 'number',
              unit: 'years',
              min: 1,
              max: 20,
            },
          ],
        },
        {
          id: 'sec-kyc-4',
          title: 'Section 3.4: Onboarding Document Verification Control',
          topic: 'onboarding-check',
          text: 'All new retail and SME borrower onboarding requires digital authenticity verification prior to sanction.',
          values: { onboardingVerificationEnabled: true },
          fields: [
            {
              key: 'onboardingVerificationEnabled',
              label: 'Pre-onboarding authenticity verification enabled',
              valueType: 'boolean',
            },
          ],
        },
      ],
    },

    // -------------------------------------------------------------------------
    // Pack B: incident-reporting
    // -------------------------------------------------------------------------
    {
      id: 'incident-reporting',
      scenario: 'compliance',
      title: 'Cyber & Fraud Incident Reporting',
      persona: 'Fictional Circular S-2026-204 vs Policy',
      summary:
        'Tests shortened cyber/fraud reporting hours and officer designation for Upper and Middle layers while leaving Base layer exempt.',
      tests: 'Layer changes applicability. Switch to Base and nothing applies.',
      circularRef: 'FICTIONAL-CIRCULAR-S-2026-204',
      circularTitle: 'Fictional Direction on Cyber and Fraud Incident Reporting',
      policyTitle: 'Sample Finance Co Incident Response Policy v1.4',
      policyVersion: 'v1.4 (Fictional)',
      obligations: [
        {
          id: 'ob-inc-window',
          clauseRef: 'Clause S-204.1',
          title: 'Maximum cyber or fraud incident reporting window',
          summary:
            'Middle and Upper layer entities must notify the supervisory portal within a maximum window of 6 hours of detecting any material cyber or fraud incident. Base layer entities are exempt from mandatory early portal filing.',
          topic: 'reporting-window',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'max-hours', value: 6 },
          policyKey: 'incidentReportMaxHours',
          ownerFunction: 'IT',
          effectiveDate: '2026-10-01',
          graceDays: 30,
          whyItMatters:
            'Slow external escalation limits coordinated containment when payment or credential compromises propagate.',
        },
        {
          id: 'ob-inc-officer',
          clauseRef: 'Clause S-204.2',
          title: 'Named Incident Response Officer',
          summary:
            'Middle and Upper layer entities must designate a named Incident Response Officer accountable for supervisory escalation. Base layer entities are exempt.',
          topic: 'incident-officer',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'exists' },
          policyKey: 'namedIncidentOfficer',
          ownerFunction: 'Risk',
          effectiveDate: '2026-10-01',
          graceDays: 30,
          whyItMatters:
            'Unclear incident ownership causes coordination delays during live outages or suspected fraud events.',
        },
      ],
      policySections: [
        {
          id: 'sec-inc-1',
          title: 'Section 5.1: Escalation Timeline',
          topic: 'reporting-window',
          text: 'Detected security or fraud events shall be compiled and reported by Operations within 24 hours of confirmation.',
          values: { incidentReportMaxHours: 24 },
          fields: [
            {
              key: 'incidentReportMaxHours',
              label: 'Incident reporting window (hours)',
              valueType: 'number',
              unit: 'hours',
              min: 1,
              max: 168,
            },
          ],
        },
        {
          id: 'sec-inc-2',
          title: 'Section 5.2: Designated Incident Officer',
          topic: 'incident-officer',
          text: 'The Head of Information Risk serves as the named Incident Response Officer for all supervisory communications.',
          values: { namedIncidentOfficer: true },
          fields: [
            {
              key: 'namedIncidentOfficer',
              label: 'Named Incident Response Officer designated',
              valueType: 'boolean',
            },
          ],
        },
      ],
    },

    // -------------------------------------------------------------------------
    // Pack C: ai-vendor-governance
    // -------------------------------------------------------------------------
    {
      id: 'ai-vendor-governance',
      scenario: 'compliance',
      title: 'AI Model & Vendor Governance',
      persona: 'Fictional Circular S-2026-309 vs Policy',
      summary:
        'Tests AI/vendor inventory controls, annual governance reviews, and automated decision explanation logging (Middle & Upper only for logging).',
      tests: 'Missing clauses and one aligned item.',
      circularRef: 'FICTIONAL-CIRCULAR-S-2026-309',
      circularTitle: 'Fictional Advisory Circular on AI Models & External Vendors',
      policyTitle: 'Sample Finance Co Model Governance Policy v1.0',
      policyVersion: 'v1.0 (Fictional)',
      obligations: [
        {
          id: 'ob-ai-inventory',
          clauseRef: 'Clause S-309.1',
          title: 'Maintain register of AI models and external vendors',
          summary:
            'All Base, Middle, and Upper layer entities using scoring or automated workflows must maintain a documented inventory of internal models and external vendors.',
          topic: 'ai-inventory',
          appliesTo: ['Base', 'Middle', 'Upper'],
          requirement: { kind: 'exists' },
          policyKey: 'aiVendorInventoryMaintained',
          ownerFunction: 'IT',
          effectiveDate: '2026-10-20',
          graceDays: 30,
          whyItMatters:
            'Uninventoried vendor models create blind spots during third-party outages, model drift, or data breaches.',
        },
        {
          id: 'ob-ai-review',
          clauseRef: 'Clause S-309.2',
          title: 'Maximum interval between model governance reviews',
          summary:
            'All supervised layers (Base, Middle, Upper) must perform a formal governance review of statistical or automated models at least once every 1 year.',
          topic: 'annual-review',
          appliesTo: ['Base', 'Middle', 'Upper'],
          requirement: { kind: 'max-years', value: 1 },
          policyKey: 'aiReviewMaxYears',
          ownerFunction: 'Risk',
          effectiveDate: '2026-10-20',
          graceDays: 30,
          whyItMatters:
            'Periodic reviews detect silent performance decay as borrower populations evolve.',
        },
        {
          id: 'ob-ai-explain-log',
          clauseRef: 'Clause S-309.3',
          title: 'Log explanation traces for automated lending decisions',
          summary:
            'Middle and Upper layer entities deploying automated underwriting must log reason codes and explanation traces for every adverse or manual-review outcome. Base layer entities are exempt.',
          topic: 'explanation-logging',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'exists' },
          policyKey: 'automatedDecisionExplanationLogged',
          ownerFunction: 'Credit',
          effectiveDate: '2026-11-01',
          graceDays: 45,
          whyItMatters:
            'Without explanation traces, credit teams cannot justify or audit why specific applications were declined.',
        },
      ],
      policySections: [
        {
          id: 'sec-ai-1',
          title: 'Section 4.1: Annual Model Review Cadence',
          topic: 'annual-review',
          text: 'All automated decision models undergo a documented validation review every 1 year before the Risk Committee.',
          values: { aiReviewMaxYears: 1 },
          fields: [
            {
              key: 'aiReviewMaxYears',
              label: 'Governance review interval (years)',
              valueType: 'number',
              unit: 'years',
              min: 1,
              max: 10,
            },
          ],
        },
        {
          id: 'sec-ai-2',
          title: 'Section 4.2: Third-Party Vendor Register',
          topic: 'ai-inventory',
          text: 'This policy edition contains no vendor or AI model inventory mandate.',
          values: { aiVendorInventoryMaintained: null },
          fields: [
            {
              key: 'aiVendorInventoryMaintained',
              label: 'AI model & vendor inventory register maintained',
              valueType: 'boolean',
            },
          ],
        },
        {
          id: 'sec-ai-3',
          title: 'Section 4.3: Automated Decision Explainability Logging',
          topic: 'explanation-logging',
          text: 'No explicit automated decision explanation logging requirement is specified in this document.',
          values: { automatedDecisionExplanationLogged: null },
          fields: [
            {
              key: 'automatedDecisionExplanationLogged',
              label: 'Explanation traces logged for automated decisions',
              valueType: 'boolean',
            },
          ],
        },
      ],
    },

    // -------------------------------------------------------------------------
    // Pack D: amendment-change (original + amendment + policy matching original)
    // -------------------------------------------------------------------------
    {
      id: 'amendment-change',
      scenario: 'compliance',
      title: 'Grievance SLA & Subsequent Amendment',
      persona: 'Fictional Circular S-2026-412 + Amendment A1',
      summary:
        'An original circular sets a 15-day grievance acknowledgment window matching current policy, then Amendment A1 tightens it to 7 days with a moved effective date.',
      tests: 'A later amendment makes a compliant policy outdated.',
      circularRef: 'FICTIONAL-CIRCULAR-S-2026-412',
      circularTitle: 'Fictional Direction on Customer Grievance Turnaround',
      policyTitle: 'Sample Finance Co Customer Grievance Charter v3.0',
      policyVersion: 'v3.0 (Fictional)',
      obligations: [
        {
          id: 'ob-amd-response',
          clauseRef: 'Clause S-412.1',
          title: 'Maximum customer grievance acknowledgment SLA',
          summary:
            'All Base, Middle, and Upper layer entities must issue a written grievance acknowledgment with tracking reference within a maximum of 15 days of receipt.',
          topic: 'grievance-sla',
          appliesTo: ['Base', 'Middle', 'Upper'],
          requirement: { kind: 'max-days', value: 15 },
          policyKey: 'grievanceAckMaxDays',
          ownerFunction: 'Operations',
          effectiveDate: '2026-07-01',
          graceDays: 30,
          whyItMatters:
            'Exceeding updated turnaround limits breaches statutory customer service obligations after amendment cutover.',
        },
        {
          id: 'ob-amd-escalation',
          clauseRef: 'Clause S-412.2',
          title: 'Board escalation matrix for unresolved grievances',
          summary:
            'Middle and Upper layer entities must maintain a documented executive escalation matrix for overdue complaints.',
          topic: 'escalation-matrix',
          appliesTo: ['Middle', 'Upper'],
          requirement: { kind: 'exists' },
          policyKey: 'grievanceEscalationEnabled',
          ownerFunction: 'Compliance',
          effectiveDate: '2026-07-01',
          graceDays: 30,
          whyItMatters:
            'Unresolved complaints without escalation paths compound regulatory and reputational exposure.',
        },
      ],
      amendment: {
        circularRef: 'FICTIONAL-CIRCULAR-S-2026-412-A1',
        title: 'Fictional Amendment A1 to Grievance Turnaround Direction',
        issuedDate: '2026-10-12',
        changes: [
          {
            obligationId: 'ob-amd-response',
            newRequirement: { kind: 'max-days', value: 7 },
            newEffectiveDate: '2026-11-01',
            newGraceDays: 21,
            newSummary:
              'By Amendment A1, Clause S-412.1 is modified to tighten maximum grievance acknowledgment SLA from 15 days to 7 days, effective 2026-11-01 with 21 grace days.',
          },
        ],
      },
      policySections: [
        {
          id: 'sec-amd-1',
          title: 'Section 2.1: Grievance Acknowledgment Service Level',
          topic: 'grievance-sla',
          text: 'Sample Finance Co issues written grievance acknowledgments within 15 days of customer complaint logging.',
          values: { grievanceAckMaxDays: 15 },
          fields: [
            {
              key: 'grievanceAckMaxDays',
              label: 'Grievance acknowledgment SLA (days)',
              valueType: 'number',
              unit: 'days',
              min: 1,
              max: 60,
            },
          ],
        },
        {
          id: 'sec-amd-2',
          title: 'Section 2.2: Escalation Matrix',
          topic: 'escalation-matrix',
          text: 'Grievances unresolved after SLA escalate automatically to the Internal Grievance Committee and Compliance Head.',
          values: { grievanceEscalationEnabled: true },
          fields: [
            {
              key: 'grievanceEscalationEnabled',
              label: 'Executive escalation matrix documented',
              valueType: 'boolean',
            },
          ],
        },
      ],
    },
  ]
}

export async function generateCompliancePacks(outputDir) {
  const datasets = buildCompliancePackDatasets()
  const manifestPacks = []

  for (const pack of datasets) {
    const packDir = path.join(outputDir, pack.id)
    await fs.mkdir(packDir, { recursive: true })
    const files = []

    const writePdfEntry = async (filename, kind, role, bytes) => {
      await fs.writeFile(path.join(packDir, filename), bytes)
      files.push({
        name: filename,
        kind,
        ...(role ? { role } : {}),
        path: `/test-docs/${pack.id}/${filename}`,
        sha256: sha256Hex(bytes),
        bytes: bytes.byteLength,
      })
    }

    // 1. Original Circular PDF
    const circularBytes = await renderRegulatoryPdf({
      packId: pack.id,
      docTitle: pack.circularTitle,
      headerBadge: ISSUING_BODY.toUpperCase(),
      metaLines: [`Ref: ${pack.circularRef}`, 'Status: Fictional Circular'],
      producer: REGULATORY_PRODUCER,
      clauses: pack.obligations.map((ob) => ({
        heading: `${ob.clauseRef} — ${ob.title}`,
        body: ob.summary,
        sublines: [
          `Applies to layers: ${ob.appliesTo.join(', ')}  |  Requirement: ${formatRequirementLine(ob.requirement)}`,
          `Effective: ${ob.effectiveDate}  |  Grace window: ${ob.graceDays} days  |  Owner: ${ob.ownerFunction}`,
        ],
      })),
    })
    const circularName = pack.amendment
      ? `${pack.id}-circular-original.pdf`
      : `${pack.id}-circular.pdf`
    await writePdfEntry(circularName, 'circular', 'original', circularBytes)

    // 2. Optional Amendment Circular PDF (Pack D only)
    if (pack.amendment) {
      const amendmentBytes = await renderRegulatoryPdf({
        packId: pack.id,
        docTitle: pack.amendment.title,
        headerBadge: `${ISSUING_BODY.toUpperCase()} · AMENDMENT`,
        metaLines: [
          `Ref: ${pack.amendment.circularRef}`,
          `Amends: ${pack.circularRef}`,
          `Issued: ${pack.amendment.issuedDate}`,
        ],
        producer: REGULATORY_PRODUCER,
        clauses: pack.amendment.changes.map((chg) => {
          const orig = pack.obligations.find((o) => o.id === chg.obligationId)
          return {
            heading: `Modification to ${orig?.clauseRef ?? chg.obligationId} (${orig?.title ?? ''})`,
            body: chg.newSummary ?? 'Modified threshold and effective date.',
            sublines: [
              `Previous requirement: ${formatRequirementLine(orig.requirement)} (effective ${orig.effectiveDate})`,
              `Amended requirement: ${formatRequirementLine(chg.newRequirement)} (effective ${chg.newEffectiveDate}, grace ${chg.newGraceDays} days)`,
            ],
          }
        }),
      })
      await writePdfEntry(
        `${pack.id}-circular-amendment.pdf`,
        'circular',
        'amendment',
        amendmentBytes,
      )
    }

    // 3. Fictional Internal Policy PDF
    const policyBytes = await renderRegulatoryPdf({
      packId: pack.id,
      docTitle: pack.policyTitle,
      headerBadge: COMPANY_NAME.toUpperCase(),
      metaLines: [`Version: ${pack.policyVersion}`, 'Type: Internal Policy Extract (Fictional)'],
      producer: POLICY_PRODUCER,
      clauses: pack.policySections.map((sec) => ({
        heading: `${sec.title} [topic: ${sec.topic}]`,
        body: sec.text,
        sublines: [
          `Parsed controls: ${Object.entries(sec.values)
            .map(([k, v]) => `${k}=${v === null ? 'NOT SPECIFIED' : String(v)}`)
            .join(', ')}`,
        ],
      })),
    })
    await writePdfEntry(`${pack.id}-policy.pdf`, 'policy', undefined, policyBytes)

    // 4. Extraction record JSON (internal scenario read; omitted from files[])
    const extractionRecord = {
      version: 1,
      packId: pack.id,
      circularTitle: pack.circularTitle,
      circularRef: pack.circularRef,
      issuingBody: ISSUING_BODY,
      companyName: COMPANY_NAME,
      policyTitle: pack.policyTitle,
      policyVersion: pack.policyVersion,
      obligations: pack.obligations,
      ...(pack.amendment ? { amendment: pack.amendment } : {}),
      policySections: pack.policySections,
    }
    const recordBytes = Buffer.from(`${JSON.stringify(extractionRecord, null, 2)}\n`, 'utf8')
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

  return manifestPacks
}
