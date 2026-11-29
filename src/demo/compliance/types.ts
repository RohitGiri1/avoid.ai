import type { NbfcLayer } from '@/data/demo'
import type { RecognizedFile } from '@/demo/types'

export type OwnerFunction = 'Compliance' | 'Risk' | 'Credit' | 'IT' | 'Operations'

export type RequirementKind = 'max-days' | 'max-hours' | 'max-years' | 'min-years' | 'exists'

export interface ObligationRequirement {
  kind: RequirementKind
  value?: number
}

export interface ParsedObligation {
  id: string
  clauseRef: string
  title: string
  summary: string
  topic: string
  appliesTo: readonly NbfcLayer[]
  requirement: ObligationRequirement
  policyKey: string
  ownerFunction: OwnerFunction
  effectiveDate: string
  graceDays: number
  whyItMatters: string
}

export interface PolicyFieldSpec {
  key: string
  label: string
  valueType: 'number' | 'boolean'
  unit?: string
  min?: number
  max?: number
}

export interface ParsedPolicySection {
  id: string
  title: string
  topic: string
  text: string
  values: Readonly<Record<string, number | boolean | null>>
  fields?: readonly PolicyFieldSpec[]
}

export interface AmendmentOverride {
  obligationId: string
  newRequirement?: ObligationRequirement
  newEffectiveDate?: string
  newGraceDays?: number
  newSummary?: string
}

export interface ComplianceExtractionRecord {
  version: 1
  packId: string
  circularTitle: string
  circularRef: string
  issuingBody: string
  companyName: string
  policyTitle: string
  policyVersion: string
  obligations: readonly ParsedObligation[]
  amendment?: {
    circularRef: string
    title: string
    issuedDate: string
    changes: readonly AmendmentOverride[]
  }
  policySections: readonly ParsedPolicySection[]
}

export interface ComplianceInput {
  packId: string
  recognized: readonly RecognizedFile[]
  hasAmendmentFile: boolean
  layer: NbfcLayer
  policyValueOverrides: Readonly<Record<string, number | boolean | null>>
  pendingAuditMessages: readonly string[]
  editHistory: readonly string[]
}

export interface EffectiveObligation extends ParsedObligation {
  amendedFromRequirement?: ObligationRequirement
  amendedFromEffectiveDate?: string
  amendedFromGraceDays?: number
  wasAmended: boolean
}

export interface ObligationApplicability {
  obligationId: string
  clauseRef: string
  title: string
  applies: boolean
  reason: string
  obligation: EffectiveObligation
}

export type MappingOutcomeKind = 'aligned' | 'weaker' | 'missing' | 'outdated'

export interface PolicyComparisonResult {
  obligationId: string
  clauseRef: string
  title: string
  topic: string
  policyKey: string
  applies: boolean
  outcome: MappingOutcomeKind
  requiredText: string
  policyText: string
  policyQuote: string
  sectionTitle: string
  whyItMatters: string
  ownerFunction: OwnerFunction
  effectiveDate: string
  graceDays: number
  wasAmended: boolean
  rawPolicyValue: number | boolean | null | undefined
}

export interface AmendmentDiffEntry {
  obligationId: string
  clauseRef: string
  title: string
  requirementDiff?: string
  effectiveDateDiff?: string
  graceDaysDiff?: string
}

export type TaskStatus = 'Overdue' | 'Due soon' | 'Upcoming'
export type TaskPriority = 'High' | 'Medium' | 'Low'

export interface ComplianceTask {
  id: string
  obligationId: string
  clauseRef: string
  title: string
  owner: OwnerFunction
  dueDate: string
  daysRemaining: number
  status: TaskStatus
  priority: TaskPriority
  outcome: MappingOutcomeKind
}

export interface ComplianceSuggestion {
  label: 'Suggested next action'
  text: string
  hasAction: boolean
}

export interface ComplianceState {
  packId: string
  packTitle: string
  circularName: string
  policyName: string
  amendmentName?: string
  hasAmendment: boolean
  layer: NbfcLayer
  demoAsOf: string
  fileLabels: readonly string[]
  extractionRecord: ComplianceExtractionRecord | null
  effectiveObligations: readonly EffectiveObligation[]
  applicability: readonly ObligationApplicability[]
  comparisons: readonly PolicyComparisonResult[]
  diffs: readonly AmendmentDiffEntry[]
  tasks: readonly ComplianceTask[]
  conceptSummary: string
  suggestion: ComplianceSuggestion | null
  signOff: {
    choice: 'Accept plan' | 'Request changes'
    note: string
  } | null
  editCount: number
  editHistory: readonly string[]
}
