export interface JourneyStage {
  id: string
  label: string
  rebuilt: boolean
}

export type FlowActor = 'human' | 'code' | 'ai' | 'none'

export interface TodayFlowStep {
  id: string
  title: string
  actor: 'human' | 'none'
  note?: string
}

export interface AvoidFlowStep {
  id: string
  title: string
  actor: 'code' | 'ai' | 'human' | 'none'
  subLabel?: string
  note?: string
}

export const stages: readonly JourneyStage[] = [
  { id: 'lead', label: 'Lead', rebuilt: false },
  { id: 'kyc', label: 'KYC', rebuilt: false },
  { id: 'underwriting', label: 'Underwriting', rebuilt: true },
  { id: 'sanction', label: 'Sanction', rebuilt: false },
  { id: 'disburse', label: 'Disburse', rebuilt: false },
  { id: 'service', label: 'Service', rebuilt: false },
  { id: 'collect', label: 'Collect', rebuilt: false },
  { id: 'close', label: 'Close', rebuilt: false },
] as const

export const todayFlow: readonly TodayFlowStep[] = [
  { id: 'today-1', title: 'PDFs arrive', actor: 'none' },
  { id: 'today-2', title: 'Read by hand', actor: 'human' },
  { id: 'today-3', title: 'Judgement call', actor: 'human' },
  { id: 'today-4', title: 'Decision', actor: 'human' },
] as const

export const todayFootnote = 'Hard to audit. Easy to miss.'

export const avoidFlow: readonly AvoidFlowStep[] = [
  { id: 'avoid-1', title: 'Documents arrive', actor: 'none' },
  { id: 'avoid-2', title: 'Extracted and verified', actor: 'code' },
  {
    id: 'avoid-3',
    title: 'Cross-checked and flagged',
    actor: 'ai',
    subLabel: 'statement · GST · ITR · bureau',
    note: 'concept',
  },
  { id: 'avoid-4', title: 'Analyst decides, with evidence', actor: 'human' },
] as const

export const avoidFootnote = 'Every number traceable. A human decides.'

export const reinventCopy = {
  cornerLabel: 'Concept design',
  rebuiltBadge: 'Rebuilt',
  todayLabel: 'Today',
  avoidLabel: 'With Avoid',
  evidenceNote:
    'Many lenders already automate parts of this. Our bet is to rebuild the whole step around evidence.',
  closingLine: 'The analyst still decides.',
} as const
