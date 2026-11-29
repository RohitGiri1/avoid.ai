export const demoCopy = {
  hubTitle: 'Try Avoid',
  bannerBase: 'Concept demo. Sample data only. Your files stay in your browser.',
  honestyLine: 'Extraction on sample packs is pre-recorded. Checks and calculations run live.',
  privacyTitle: 'Privacy',
  privacyNote:
    'There is no backend. Files you select or drop are hashed and checked locally in memory inside your browser—they are never uploaded or stored in localStorage, sessionStorage, or IndexedDB.',
  sidebarTitle: 'Docs for test',
  emptyPacks: 'No sample packs yet',
  unrecognisedMessage:
    'This concept demo only knows its own sample packs. Real processing arrives with the pilot.',
  fallbackRecognisedNote: 'Recognised by name only',
  tabLabels: {
    underwriting: 'Underwriting',
    compliance: 'Compliance',
  },
  stepTagLabels: {
    recorded: 'Pre-recorded',
    live: 'Live in browser',
    'ai-concept': 'AI (concept)',
    human: 'Human',
  },
  actorLegend: {
    code: 'Deterministic code',
    ai: 'Illustrative AI concept',
    human: 'Human decision',
    none: 'Input',
  },
} as const

export interface UnderwritingPolicyConfig {
  incomeTolerancePct: number
  obligationTolerancePct: number
  foirLimitPct: number
  assumedAnnualRatePct: number
  roundingPatternThresholdPct: number
  cashShareThresholdPct: number
  turnoverReconciliationTolerancePct: number
  thinBureauHistoryMonths: number
  minIncomeVariabilityCvPct: number
  thinMonthEndBufferMultiplier: number
}

export const underwritingPolicy: UnderwritingPolicyConfig = {
  incomeTolerancePct: 15,
  obligationTolerancePct: 15,
  foirLimitPct: 50,
  assumedAnnualRatePct: 14,
  roundingPatternThresholdPct: 75,
  cashShareThresholdPct: 30,
  turnoverReconciliationTolerancePct: 15,
  thinBureauHistoryMonths: 12,
  minIncomeVariabilityCvPct: 25,
  thinMonthEndBufferMultiplier: 1.0,
}

export const underwritingPolicyDisclosure = {
  buttonLabel: 'Policy used (illustrative, not RBI or industry norms)',
  badgeLabel: 'illustrative',
  note: 'All thresholds below are illustrative demo parameters defined solely for this concept prototype. They do not represent RBI mandates or production NBFC underwriting policy.',
} as const

export const DEMO_AS_OF = '2026-11-15'

export type NbfcLayer = 'Base' | 'Middle' | 'Upper'

export interface CompliancePolicyConfig {
  dueSoonDays: number
  defaultLayer: NbfcLayer
}

export const compliancePolicy: CompliancePolicyConfig = {
  dueSoonDays: 14,
  defaultLayer: 'Middle',
}

export const complianceCopy = {
  banner: 'Concept preview of Phase 2. Phase 1 (Underwriting) is the module in development.',
  fictionalNote:
    'All regulations in these samples are fictional. Not legal advice. Applicability and mapping logic is illustrative.',
  extractionNote:
    'In the product a model reads the clauses. In this concept, structured fields recorded at extraction stand in for that.',
  demoDateLabel: 'Demo date',
  layerHelpLabel: 'illustrative applicability',
  dueSoonBadge: 'Due soon <= 14 days (illustrative)',
} as const
