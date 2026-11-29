import type { ClaimId } from '@/data/claims'

export interface TrustLayerItem {
  id: 'code' | 'ai' | 'human'
  title: string
  sentence: string
  badge: string
}

export interface TrustPrincipleCard {
  id: string
  title: string
  line: string
  badge?: string
  disclaimer?: string
  claimChips?: readonly { claimId: ClaimId; label: string }[]
}

export const trustCopy = {
  cornerLabel: 'How it works',
  headlineParts: [
    { text: 'Code ', italic: false },
    { text: 'calculates', italic: true },
    { text: '. AI ', italic: false },
    { text: 'explains', italic: true },
    { text: '. Humans ', italic: false },
    { text: 'decide', italic: true },
    { text: '.', italic: false },
  ] as const,
} as const

export const trustLayers: readonly TrustLayerItem[] = [
  {
    id: 'code',
    title: 'Code calculates.',
    sentence: 'Arithmetic, income, obligations and flags come from deterministic rules.',
    badge: 'Live in the demo',
  },
  {
    id: 'ai',
    title: 'AI explains.',
    sentence:
      'A model reads messy documents and drafts the summary from verified facts. It never sets the outcome.',
    badge: 'Concept in the demo',
  },
  {
    id: 'human',
    title: 'Humans decide.',
    sentence: 'The analyst makes the call with the evidence in front of them.',
    badge: 'Recorded in the audit trail',
  },
] as const

export const trustPrinciples: readonly TrustPrincipleCard[] = [
  {
    id: 'traceable',
    title: 'Every number traceable',
    line: 'Each step is logged with file hashes.',
    badge: 'Shown in the demo audit trail',
  },
  {
    id: 'no-black-box',
    title: 'No black-box decisions',
    line: 'Suggestions come with reasons. The decision stays human.',
  },
  {
    id: 'in-india-processing',
    title: 'Built for in-India processing',
    line: 'Designed so customer data stays in India.',
    claimChips: [
      {
        claimId: 'digital-lending-data-localisation',
        label: 'RBI Digital Lending Directions (May 2025)',
      },
    ],
    disclaimer: 'A design principle, not a certification.',
  },
  {
    id: 'coherence-over-formatting',
    title: 'Coherence over formatting',
    line: 'Perfect-looking documents can still disagree with each other.',
    claimChips: [
      {
        claimId: 'synthetic-statements-press',
        label: 'Industry reports: synthetic docs',
      },
      {
        claimId: 'synthetic-statements-vendor',
        label: 'Verification research',
      },
    ],
  },
] as const
