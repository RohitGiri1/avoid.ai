import type { ClaimId } from '@/data/claims'
import type { ValidationStepId } from '@/data/validation'

export interface LandscapeExistingVendor {
  id: 'perfios' | 'finbox' | 'aa-and-others'
  name: string
  summary: string
  tag: 'Vendor claims' | 'Vendor claims and press'
  chips: readonly { claimId: ClaimId; label: string }[]
}

export interface LandscapeBet {
  id: string
  title: string
  body: string
  test: ValidationStepId
}

export const existingVendors: readonly LandscapeExistingVendor[] = [
  {
    id: 'perfios',
    name: 'Perfios',
    summary:
      'Bank statement, tax and GST analysis suite with marketplace-listed fraud checks across institution workflows.',
    tag: 'Vendor claims and press',
    chips: [
      { claimId: 'perfios-bsa', label: 'Marketplace listing: Perfios BSA' },
      { claimId: 'perfios-suite', label: 'Press case coverage: Perfios suite' },
    ],
  },
  {
    id: 'finbox',
    name: 'FinBox',
    summary:
      'BankConnect statement analysis over PDFs and Account Aggregator feeds, rule checks and document fingerprinting.',
    tag: 'Vendor claims',
    chips: [
      { claimId: 'finbox-bankconnect', label: 'FinBox BankConnect' },
      { claimId: 'finbox-fraud', label: 'FinBox Fraud Analyser' },
    ],
  },
  {
    id: 'aa-and-others',
    name: 'Account Aggregators and others',
    summary:
      'Account Aggregators transport consented financial data while statement analysers and document-fraud tools parse it.',
    tag: 'Vendor claims',
    chips: [{ claimId: 'others-and-aa', label: 'Provider and AA ecosystem notes' }],
  },
] as const

export const landscapeBets: readonly LandscapeBet[] = [
  {
    id: 'bet-ai-formats',
    title: 'AI that reads what templates miss.',
    body: 'A model reads unfamiliar layouts. Code verifies every number it extracts.',
    test: 'benchmark',
  },
  {
    id: 'bet-evidence',
    title: 'Evidence before opinions.',
    body: 'Every flag shows its reason, its rows and its audit trail. The analyst decides.',
    test: 'shadow',
  },
  {
    id: 'bet-india',
    title: 'In-India by design.',
    body: 'Deployable so customer data stays in India.',
    test: 'security',
  },
  {
    id: 'bet-one-base',
    title: 'One base, two modules.',
    body: 'Underwriting first. Compliance reuses the same document AI.',
    test: 'discovery',
  },
  {
    id: 'bet-mid-size',
    title: 'Packaged for mid-size NBFCs.',
    body: 'Pricing and onboarding sized for teams without a large tech budget.',
    test: 'discovery',
  },
] as const

export const landscapeCopy = {
  cornerLabel: 'Where we play',
  headlinePrefix: 'The incumbents are strong. Our ',
  headlineAccent: 'bet',
  headlineSuffix: ' is different.',
  subline:
    'Statement analysis and fraud checks already exist. Here is what we are betting on, and how we will test it.',
  leftTitle: 'What exists today',
  rightTitle: 'Our bets',
  hypothesisBadge: 'Hypothesis',
  howWeTestLabel: 'How we test it',
  footer: 'Each bet is a hypothesis. Next: how we test them.',
  disclaimer:
    'Based on public pages. Not exhaustive. Capabilities are the vendors’ own claims. Names are shown for orientation.',
} as const
