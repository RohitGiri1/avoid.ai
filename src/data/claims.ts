import type { SourceType } from '@/data/stats'

export interface ClaimSource {
  label: string
  url: string
  type: SourceType
  asOf?: string
}

export interface ClaimEntry {
  id: string
  text: string
  note?: string
  kind: 'cited'
  advisory?: boolean
  sources: readonly ClaimSource[]
}

export const claims: readonly ClaimEntry[] = [
  {
    id: 'fraud-directions-2026',
    text: 'RBI’s NBFC Fraud Risk Management Directions, 2026 (31 July 2026, effective immediately) apply to Upper Layer, Middle Layer and Base Layer NBFCs with assets of INR 500 crore and above; they require a Board-approved fraud policy and compliance with natural justice before fraud classification, and an Early Warning Signal framework for Upper and Middle Layer NBFCs.',
    kind: 'cited',
    sources: [
      {
        label: 'RBI Master Directions',
        url: 'https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13590',
        type: 'primary',
        asOf: '2026-07-31',
      },
    ],
  },
  {
    id: 'free-ai',
    text: 'RBI’s FREE-AI committee report (13 August 2025) sets out six pillars, 26 recommendations and seven guiding principles, including explainability and accountability. It is advisory at present.',
    kind: 'cited',
    advisory: true,
    sources: [
      {
        label: 'RBI FREE-AI Committee Report',
        url: 'https://rbi.org.in/scripts/PublicationReportDetails.aspx?ID=1306',
        type: 'primary',
        asOf: '2025-08-13',
      },
      {
        label: 'Legal500 (advisory-status note)',
        url: 'https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/rbis-free-ai-framework-navigating-the-legal-and-regulatory-landscape',
        type: 'secondary',
      },
    ],
  },
  {
    id: 'synthetic-statements-press',
    text: 'Industry executives say synthetic bank statements and video-KYC deepfakes are being produced with low-cost AI models; one source cited a fraud of INR 15 to 20 crore at an NBFC from such applications (anonymous).',
    kind: 'cited',
    sources: [
      {
        label: 'Business Standard — Smaller AI models',
        url: 'https://www.business-standard.com/technology/artificial-intelligence/smaller-ai-models-likely-powering-india-s-escalating-deepfake-menace-126062000009_1.html',
        type: 'press',
        asOf: 'June 2026',
      },
      {
        label: 'Business Standard — Deepfake fraud threat',
        url: 'https://www.business-standard.com/technology/tech-news/low-cost-ai-models-are-fuelling-india-s-growing-deepfake-fraud-threat-126061700977_1.html',
        type: 'press',
        asOf: 'June 2026',
      },
    ],
  },
  {
    id: 'synthetic-statements-vendor',
    text: 'Vendors report that fully AI-generated statements can pass format checks, with clean metadata and running balances that add up; one anonymised NBFC case reports a loss of INR 20 crore.',
    kind: 'cited',
    sources: [
      {
        label: 'FinBox Research',
        url: 'https://research.finbox.in/newsletter/infinite-loop/why-verification-cant-be-a-one-time-check/',
        type: 'vendor',
        asOf: '2026-11',
      },
      {
        label: 'Precisa on Indie Hackers',
        url: 'https://www.indiehackers.com/post/what-tampered-financial-documents-actually-look-like-in-india-and-why-theyre-getting-harder-to-catch-Map5Onvc7Gc83V9570sJ',
        type: 'vendor',
        asOf: '2026-11',
      },
    ],
  },
  {
    id: 'digital-lending-data-localisation',
    text: 'RBI’s Digital Lending Directions, 2025 (issued 8 May 2025, reference RBI/2025-26/36) require borrower data to be stored on servers located in India; data processed outside India must be deleted from foreign servers and brought back to India within 24 hours.',
    note: 'Applies to digital lending by regulated entities.',
    kind: 'cited',
    sources: [
      {
        label: 'Grant Thornton India — RBI Regulatory Banking Insights (May 2025)',
        url: 'https://www.grantthornton.in/globalassets/1.-member-firms/india/assets/pdfs/newsletters/rbi_reg_banking_insights_may_2025.pdf',
        type: 'secondary',
        asOf: '2025-05',
      },
      {
        label: 'AZB & Partners — Digital Lending Directions 2025',
        url: 'https://www.azbpartners.com/wp-content/uploads/2025/05/AZB-Update-Digital-Lending-Directions-2025.pdf',
        type: 'secondary',
        asOf: '2025-05',
      },
      {
        label: 'JSA — Prism FinTech May 2025 Digital Lending',
        url: 'https://www.jsalaw.com/wp-content/uploads/2025/05/JSA-Prism-FinTech-May-2025-Digital-Lending.Final_.pdf',
        type: 'secondary',
        asOf: '2025-05',
      },
    ],
  },
  {
    id: 'perfios-bsa',
    text: 'Perfios offers a bank statement analyser whose marketplace listing describes a built-in fraud-check utility for flagging PDF and transaction manipulation, and says it is used by over 1,000 institutions (vendor claim).',
    kind: 'cited',
    sources: [
      {
        label: 'SoftwareOne marketplace listing for Perfios',
        url: 'https://platform.softwareone.com/product/bank-statement-analyser/PCP-1929-8966',
        type: 'vendor',
        asOf: '2026-11',
      },
    ],
  },
  {
    id: 'perfios-suite',
    text: 'Perfios also describes bank, tax and GST statement analysis, and a bank case study describes combining its statement analyser, bureau reports, income and tax statements into one credit assessment report.',
    kind: 'cited',
    sources: [
      {
        label: 'Elets BFSI',
        url: 'https://bfsi.eletsonline.com/?p=21234',
        type: 'press',
        asOf: '2026-11',
      },
      {
        label: 'IBSi Fintech Journal (21 June 2022)',
        url: 'https://ibsintelligence.com/?p=529657',
        type: 'press',
        asOf: '2026-11',
      },
    ],
  },
  {
    id: 'finbox-bankconnect',
    text: 'FinBox BankConnect analyses statements from PDF uploads and from Account Aggregator data, and says it runs over 150 built-in rule checks.',
    kind: 'cited',
    sources: [
      {
        label: 'FinBox BankConnect Fraud',
        url: 'https://www.finbox.in/lp/bcfraud',
        type: 'vendor',
        asOf: '2026-11',
      },
      {
        label: 'FinBox Research — Bank Statement Analyser',
        url: 'https://research.finbox.in/blog/bank-statement-analyser-india-2/',
        type: 'vendor',
        asOf: '2026-11',
      },
    ],
  },
  {
    id: 'finbox-fraud',
    text: 'FinBox describes document fingerprinting that scans metadata, fonts, dates, logos and structure, and detection of patterns such as fake salary credits and round-tripping of funds.',
    kind: 'cited',
    sources: [
      {
        label: 'FinBox Bank Statement Analyser — Fraud',
        url: 'https://www.finbox.in/lp/bankstatementanalyser/fraud',
        type: 'vendor',
        asOf: '2026-11',
      },
    ],
  },
  {
    id: 'others-and-aa',
    text: 'Vendor pages also name Signzy among bank statement analysis providers and Finvu and Anumati among Account Aggregators, and a document-forgery article from HyperVerge discusses forgery in the age of AI. Account Aggregators move the data; an analysis layer parses and scores it.',
    kind: 'cited',
    sources: [
      {
        label: 'FinBox Research — AA Platforms Comparison',
        url: 'https://research.finbox.in/blog/cashflow-underwriting-platforms-account-aggregator-data-comparison-india/',
        type: 'vendor',
        asOf: '2026-11',
      },
      {
        label: 'HyperVerge — Forgery in the Age of AI',
        url: 'https://hyperverge.co/blog/new-face-of-forgery-in-the-age-of-ai/',
        type: 'vendor',
        asOf: '2026-11',
      },
    ],
  },
] as const

export type ClaimId = (typeof claims)[number]['id']

export const claimsById: Record<string, ClaimEntry> = Object.fromEntries(
  claims.map((entry) => [entry.id, entry]),
)

export function getClaim(id: ClaimId): ClaimEntry {
  const entry = claimsById[id]
  if (!entry) {
    throw new Error(`Unknown claim id: ${id}`)
  }
  return entry
}
