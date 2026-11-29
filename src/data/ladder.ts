import type { ClaimId } from '@/data/claims'

export type PhaseStatus = 'building' | 'concept' | 'planned'

export interface LadderPhase {
  id: 'underwrite' | 'comply' | 'monitor' | 'collect' | 'govern'
  n: 1 | 2 | 3 | 4 | 5
  name: string
  accent: string
  job: string
  buyer: string
  status: PhaseStatus
  whyFollows: string
  demoHref?: string
  demoReady: boolean
  claimIds?: readonly ClaimId[]
}

export interface LadderGate {
  from: 1 | 2 | 3 | 4
  to: 2 | 3 | 4 | 5
  criteria: readonly [string, string, string]
}

export const STATUS_LABELS: Record<PhaseStatus, string> = {
  building: 'Building now',
  concept: 'Concept preview',
  planned: 'Planned',
}

export const phases: readonly LadderPhase[] = [
  {
    id: 'underwrite',
    n: 1,
    name: 'Avoid Underwrite',
    accent: 'Underwrite',
    job: 'Reads applicant documents, verifies every number, flags what does not add up.',
    buyer: 'Credit head',
    status: 'building',
    whyFollows: 'Smallest scope and fastest pilot. Builds trust and data access.',
    demoHref: '/demo/underwriting',
    demoReady: false,
  },
  {
    id: 'comply',
    n: 2,
    name: 'Avoid Comply',
    accent: 'Comply',
    job: 'Turns RBI circulars into obligations, gaps and owner tasks.',
    buyer: 'Compliance head',
    status: 'concept',
    whyFollows: 'Same buyer ecosystem, regulation-driven budgets, and it reuses the document AI.',
    demoHref: '/demo/compliance',
    demoReady: false,
  },
  {
    id: 'monitor',
    n: 3,
    name: 'Avoid Monitor',
    accent: 'Monitor',
    job: 'Early-warning signals across the live loan book.',
    buyer: 'Risk head',
    status: 'planned',
    whyFollows:
      'Needs portfolio data that Phase 1 trust unlocks. RBI expects early-warning frameworks at larger NBFCs.',
    claimIds: ['fraud-directions-2026'],
    demoReady: false,
  },
  {
    id: 'collect',
    n: 4,
    name: 'Avoid Collect',
    accent: 'Collect',
    job: 'Predicts who slips next and suggests the next best action.',
    buyer: 'Collections head',
    status: 'planned',
    whyFollows: 'Directly tied to credit losses, but needs repayment data and deeper integration.',
    demoReady: false,
  },
  {
    id: 'govern',
    n: 5,
    name: 'Avoid Govern',
    accent: 'Govern',
    job: 'Explainability, audit trails and incident logs for AI in lending.',
    buyer: 'CRO / Board',
    status: 'planned',
    whyFollows: 'As AI use grows, lenders need proof of how decisions were made.',
    claimIds: ['free-ai'],
    demoReady: false,
  },
] as const

export const gates: readonly LadderGate[] = [
  {
    from: 1,
    to: 2,
    criteria: [
      'Shadow-mode pilot completed with an NBFC',
      'Accuracy target agreed with the pilot NBFC and met',
      'First paying NBFC',
    ],
  },
  {
    from: 2,
    to: 3,
    criteria: [
      'Phase 2 live with a paying NBFC',
      'Portfolio data access agreed',
      'Security review passed',
    ],
  },
  {
    from: 3,
    to: 4,
    criteria: [
      'Early-warning module live in production',
      'Repayment data integrated with the NBFC’s loan system',
      'Impact measured with a customer',
    ],
  },
  {
    from: 4,
    to: 5,
    criteria: [
      'Collections module live',
      'Clients asking for audit and explainability tooling',
      'Incident reporting process in place',
    ],
  },
] as const

export const ladderCopy = {
  cornerLabel: 'Product roadmap',
  headline: 'One step at a time.',
  subline: 'Each module unlocks only after the previous one works.',
  simulateLabel: 'Simulate the gates',
  simulateTag: 'Illustrative simulation, not real progress',
  ladderNote: 'Phase 1 is the only module in development.',
  hypothesisBadge: 'Our hypothesis',
  phaseOneGateNote: 'Starting now. No gate.',
  unlockedSimLabel: 'Unlocked in simulation',
  lockedSimLabel: 'Locked',
} as const

export function getGateIntoPhase(phaseNumber: LadderPhase['n']): LadderGate | null {
  return gates.find((gate) => gate.to === phaseNumber) ?? null
}
