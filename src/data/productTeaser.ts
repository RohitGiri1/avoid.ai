export interface TeaserLedgerRow {
  rowNumber: number
  date: string
  narration: string
  debit: number
  credit: number
  balance: number
}

export interface TeaserFlagSummary {
  title: string
  severity: 'high' | 'medium' | 'low'
}

export interface TeaserPackSnapshot {
  id: string
  title: string
  persona: string
  tests: string
  arithmeticPasses: boolean
  failingRow: number | null
  flags: readonly TeaserFlagSummary[]
  suggestedAction: string
  headline: string
  ledgerExcerpt: readonly TeaserLedgerRow[]
}

export interface TeaserPipelineNode {
  id: 'read' | 'verify-arithmetic' | 'cross-check' | 'summarise' | 'suggest'
  label: string
  tag: 'Pre-recorded' | 'Live in browser' | 'AI (concept)'
}

export const productTeaserCopy = {
  cornerLabel: 'Preview of the demo',
  headlinePrefix: 'Drop a statement. Watch Avoid',
  headlineAccent: 'think.',
  honestyLine:
    'Sample data. This preview replays results from the demo; the demo runs the checks live.',
  defaultPackId: 'perfect-on-paper',
  stackLabel: 'Sample data',
  stackWatermark: 'SAMPLE',
  primaryCtaLabel: 'Try it yourself',
  secondaryCtaLabel: 'See the compliance concept preview',
  belowLine: 'Five sample packs you can download and run.',
  selectorAriaLabel: 'Sample underwriting packs',
  ledgerCaption: 'Six-row statement excerpt (sample data)',
} as const

export const teaserPipelineNodes: readonly TeaserPipelineNode[] = [
  { id: 'read', label: 'Read', tag: 'Pre-recorded' },
  { id: 'verify-arithmetic', label: 'Verify arithmetic', tag: 'Live in browser' },
  { id: 'cross-check', label: 'Cross-check sources', tag: 'Live in browser' },
  { id: 'summarise', label: 'Summarise', tag: 'AI (concept)' },
  { id: 'suggest', label: 'Suggest next action', tag: 'Live in browser' },
] as const

export function deriveTeaserHeadline(suggestedActionText: string): string {
  if (suggestedActionText.startsWith('Do not proceed')) return 'Do not proceed'
  if (suggestedActionText.startsWith('Escalate')) return 'Escalate'
  if (suggestedActionText.startsWith('Counter-offer')) return 'Counter-offer'
  if (suggestedActionText.startsWith('Manual review')) return 'Manual review'
  return 'Proceed'
}
