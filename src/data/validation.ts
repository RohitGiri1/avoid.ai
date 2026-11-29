import { getGateIntoPhase } from '@/data/ladder'
import type { StatKind } from '@/data/stats'

export type ValidationStepId = 'discovery' | 'benchmark' | 'shadow' | 'security' | 'decide'

export interface ValidationTarget {
  value: number
  unit: string
  kind: Extract<StatKind, 'plan'>
}

export interface ValidationStep {
  id: ValidationStepId
  n: 1 | 2 | 3 | 4 | 5
  status: 'planned'
  title: string
  does: string
  measure: string
  successLooksLike: string
  ifWrong: string
  target?: ValidationTarget
  note?: string
}

export interface ValidationUnknown {
  id: string
  text: string
  answeredBy: ValidationStepId
}

export interface ValidationVoice {
  quote: string
  role: string
  orgType: string
  consent: boolean
}

export const validationSteps: readonly ValidationStep[] = [
  {
    id: 'discovery',
    n: 1,
    status: 'planned',
    title: 'Listen first.',
    does: 'Interview credit, risk and compliance heads at NBFCs, starting with mid-size lenders.',
    measure:
      'What they use today, what hurts, what they would pay for, and whether they would switch.',
    successLooksLike: 'Clear, repeated pain that our bets address.',
    ifWrong: 'Change the focus before building more.',
    target: { value: 10, unit: 'conversations', kind: 'plan' },
  },
  {
    id: 'benchmark',
    n: 2,
    status: 'planned',
    title: 'Measure on real formats.',
    does: 'Run the analyser on a hand-labelled set of statements and compare with the answer key.',
    measure: 'Accuracy per field, failure cases, tokens and time per file.',
    successLooksLike: 'Accuracy targets agreed with a pilot NBFC are met.',
    ifWrong: 'Fix extraction or narrow the supported formats.',
    target: { value: 200, unit: 'statements', kind: 'plan' },
    note: 'These measurements replace the estimates in the business model.',
  },
  {
    id: 'shadow',
    n: 3,
    status: 'planned',
    title: 'Run beside the analysts.',
    does: 'Shadow-mode pilot. Compare our flags with analyst decisions. No live decisions.',
    measure: 'Agreement with analysts, false alarms, time saved per file.',
    successLooksLike: 'Analysts find the evidence useful and the flags credible.',
    ifWrong: 'Rework flags and explanations.',
    target: { value: 1, unit: 'NBFC', kind: 'plan' },
  },
  {
    id: 'security',
    n: 4,
    status: 'planned',
    title: 'Be ready for vendor review.',
    does: 'Independent VAPT report, data processing agreement and an in-India deployment plan.',
    measure: 'Findings closed before pilot go-live.',
    successLooksLike: 'Passes the NBFC’s vendor review.',
    ifWrong: 'Delay go-live and fix prior to rollout.',
    target: { value: 1, unit: 'VAPT report', kind: 'plan' },
  },
  {
    id: 'decide',
    n: 5,
    status: 'planned',
    title: 'Unlock the next gate.',
    does: 'Open Phase 2 once all Phase 1 gate criteria are met.',
    measure: 'The three Gate 1 to 2 criteria on the ladder.',
    successLooksLike: 'All three met.',
    ifWrong: 'Stay on Phase 1.',
  },
] as const

export const validationUnknowns: readonly ValidationUnknown[] = [
  {
    id: 'unknown-volume',
    text: 'How many files NBFCs process each month.',
    answeredBy: 'discovery',
  },
  {
    id: 'unknown-switching',
    text: 'Whether NBFCs would switch from what they use today.',
    answeredBy: 'discovery',
  },
  {
    id: 'unknown-accuracy',
    text: 'Real accuracy on unusual statement formats.',
    answeredBy: 'benchmark',
  },
  {
    id: 'unknown-tokens',
    text: 'Real token usage and cost per file.',
    answeredBy: 'benchmark',
  },
  {
    id: 'unknown-segment',
    text: 'Which NBFC segment buys during initial outreach.',
    answeredBy: 'discovery',
  },
] as const

export const validationVoices: readonly ValidationVoice[] = []

export function getConsentedVoices(
  voices: readonly ValidationVoice[] = validationVoices,
): readonly ValidationVoice[] {
  return voices.filter((voice) => voice.consent === true)
}

export function getValidationGateCriteria(): readonly string[] {
  return getGateIntoPhase(2)?.criteria ?? []
}

export const validationCopy = {
  cornerLabel: 'Validation plan',
  headlinePrefix: 'From concept to ',
  headlineAccent: 'pilot',
  headlineSuffix: '.',
  subline: 'What this round must prove, and how we will know.',
  tabsAriaLabel: 'Validation plan steps',
  statusLabel: 'Planned',
  doesLabel: 'What we do',
  measureLabel: 'What we measure',
  successLabel: 'Success looks like',
  ifWrongLabel: 'If we are wrong',
  targetLabel: 'Target',
  planBadge: 'Plan',
  gateCriteriaTitle: 'Gate 1 to 2 criteria (from the product ladder)',
  gateCriteriaLinkLabel: 'View Gate 1 to 2 on the product ladder',
  unknownsTitle: 'What we do not know yet',
  answeredByLabel: 'Answered by',
  voicesTitle: 'Voices from NBFCs',
  closingLine: 'Targets are plans, not results.',
} as const
