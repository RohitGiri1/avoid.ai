import {
  compliancePolicy,
  DEMO_AS_OF,
  type CompliancePolicyConfig,
  type NbfcLayer,
} from '@/data/demo'
import { computeSha256 } from '@/demo/recognition'
import type { Pack } from '@/demo/types'
import type {
  AmendmentDiffEntry,
  ComplianceExtractionRecord,
  ComplianceSuggestion,
  ComplianceTask,
  EffectiveObligation,
  MappingOutcomeKind,
  ObligationApplicability,
  ObligationRequirement,
  OwnerFunction,
  ParsedObligation,
  ParsedPolicySection,
  PolicyComparisonResult,
  TaskPriority,
  TaskStatus,
} from '@/demo/compliance/types'

/**
 * Pure Gregorian calendar math (Howard Hinnant algorithm) over YYYY-MM-DD strings.
 * Avoids any dependency on the system wall clock or browser clock APIs.
 */
export function parseIsoDateParts(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) {
    throw new Error(`Invalid ISO date format "${isoDate}". Expected YYYY-MM-DD.`)
  }
  return {
    year: Number.parseInt(match[1], 10),
    month: Number.parseInt(match[2], 10),
    day: Number.parseInt(match[3], 10),
  }
}

export function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor((y >= 0 ? y : y - 399) / 400)
  const yoe = y - era * 400
  const mAdj = month + (month > 2 ? -3 : 9)
  const doy = Math.floor((153 * mAdj + 2) / 5) + day - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

export function civilFromDays(z: number): { year: number; month: number; day: number } {
  const zShifted = z + 719468
  const era = Math.floor((zShifted >= 0 ? zShifted : zShifted - 146096) / 146097)
  const doe = zShifted - era * 146097
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  )
  const y = yoe + era * 400
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp + (mp < 10 ? 3 : -9)
  return {
    year: y + (m <= 2 ? 1 : 0),
    month: m,
    day: d,
  }
}

export function addDaysIso(isoDate: string, daysToAdd: number): string {
  const { year, month, day } = parseIsoDateParts(isoDate)
  const epochDays = daysFromCivil(year, month, day) + Math.trunc(daysToAdd)
  const next = civilFromDays(epochDays)
  return `${String(next.year).padStart(4, '0')}-${String(next.month).padStart(2, '0')}-${String(next.day).padStart(2, '0')}`
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoDateParts(fromIso)
  const b = parseIsoDateParts(toIso)
  return daysFromCivil(b.year, b.month, b.day) - daysFromCivil(a.year, a.month, a.day)
}

export function formatRequirementLabel(req: ObligationRequirement): string {
  switch (req.kind) {
    case 'max-years':
      return `Max ${req.value} year(s)`
    case 'min-years':
      return `Min ${req.value} year(s)`
    case 'max-hours':
      return `Max ${req.value} hour(s)`
    case 'max-days':
      return `Max ${req.value} day(s)`
    case 'exists':
      return 'Required clause / control present'
  }
}

export function formatPolicyValueLabel(
  req: ObligationRequirement,
  value: number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return 'Not specified'
  if (typeof value === 'boolean') return value ? 'Present (enabled)' : 'Disabled (not active)'
  switch (req.kind) {
    case 'max-years':
    case 'min-years':
      return `${value} year(s)`
    case 'max-hours':
      return `${value} hour(s)`
    case 'max-days':
      return `${value} day(s)`
    case 'exists':
      return String(value)
  }
}

export function resolveEffectiveObligations(
  record: ComplianceExtractionRecord,
  includeAmendment: boolean,
): { effectiveObligations: EffectiveObligation[]; diffs: AmendmentDiffEntry[] } {
  const changeMap = new Map(
    includeAmendment && record.amendment
      ? record.amendment.changes.map((c) => [c.obligationId, c])
      : [],
  )

  const diffs: AmendmentDiffEntry[] = []
  const effectiveObligations: EffectiveObligation[] = record.obligations.map(
    (ob: ParsedObligation) => {
      const chg = changeMap.get(ob.id)
      if (!chg) {
        return { ...ob, wasAmended: false }
      }

      const reqDiff =
        chg.newRequirement &&
        (chg.newRequirement.kind !== ob.requirement.kind ||
          chg.newRequirement.value !== ob.requirement.value)
          ? `${formatRequirementLabel(ob.requirement)} -> ${formatRequirementLabel(chg.newRequirement)}`
          : undefined
      const dateDiff =
        chg.newEffectiveDate && chg.newEffectiveDate !== ob.effectiveDate
          ? `${ob.effectiveDate} -> ${chg.newEffectiveDate}`
          : undefined
      const graceDiff =
        chg.newGraceDays !== undefined && chg.newGraceDays !== ob.graceDays
          ? `${ob.graceDays}d -> ${chg.newGraceDays}d`
          : undefined

      diffs.push({
        obligationId: ob.id,
        clauseRef: ob.clauseRef,
        title: ob.title,
        ...(reqDiff ? { requirementDiff: reqDiff } : {}),
        ...(dateDiff ? { effectiveDateDiff: dateDiff } : {}),
        ...(graceDiff ? { graceDaysDiff: graceDiff } : {}),
      })

      return {
        ...ob,
        summary: chg.newSummary ?? ob.summary,
        requirement: chg.newRequirement ?? ob.requirement,
        effectiveDate: chg.newEffectiveDate ?? ob.effectiveDate,
        graceDays: chg.newGraceDays ?? ob.graceDays,
        amendedFromRequirement: ob.requirement,
        amendedFromEffectiveDate: ob.effectiveDate,
        amendedFromGraceDays: ob.graceDays,
        wasAmended: true,
      }
    },
  )

  return { effectiveObligations, diffs }
}

export function checkObligationsApplicability(
  obligations: readonly EffectiveObligation[],
  layer: NbfcLayer,
  asOfDate: string = DEMO_AS_OF,
): ObligationApplicability[] {
  return obligations.map((ob) => {
    if (!ob.appliesTo.includes(layer)) {
      return {
        obligationId: ob.id,
        clauseRef: ob.clauseRef,
        title: ob.title,
        applies: false,
        reason: `Layer: ${layer} is out of scope (applies to ${ob.appliesTo.join(', ')})`,
        obligation: ob,
      }
    }
    if (diffDaysIso(asOfDate, ob.effectiveDate) > 0) {
      return {
        obligationId: ob.id,
        clauseRef: ob.clauseRef,
        title: ob.title,
        applies: false,
        reason: `Effective after demo date (${ob.effectiveDate} > ${asOfDate})`,
        obligation: ob,
      }
    }
    return {
      obligationId: ob.id,
      clauseRef: ob.clauseRef,
      title: ob.title,
      applies: true,
      reason: `Applies to ${layer} layer (effective ${ob.effectiveDate})`,
      obligation: ob,
    }
  })
}

export function satisfiesRequirement(
  req: ObligationRequirement,
  value: number | boolean | null | undefined,
): boolean {
  if (value === null || value === undefined) return false
  if (req.kind === 'exists') return value === true
  if (typeof value !== 'number' || req.value === undefined) return false

  switch (req.kind) {
    case 'max-days':
    case 'max-hours':
    case 'max-years':
      return value <= req.value
    case 'min-years':
      return value >= req.value
  }
}

export function comparePolicyObligations(
  applicability: readonly ObligationApplicability[],
  policySections: readonly ParsedPolicySection[],
  overrides: Readonly<Record<string, number | boolean | null>> = {},
): PolicyComparisonResult[] {
  const results: PolicyComparisonResult[] = []

  for (const item of applicability) {
    if (!item.applies) continue
    const ob = item.obligation
    const section = policySections.find((s) => s.topic === ob.topic)
    const rawValue = Object.prototype.hasOwnProperty.call(overrides, ob.policyKey)
      ? overrides[ob.policyKey]
      : section?.values[ob.policyKey]

    let outcome: MappingOutcomeKind
    if (rawValue === null || rawValue === undefined) {
      outcome = 'missing'
    } else if (ob.requirement.kind === 'exists' && rawValue === false) {
      outcome = 'missing'
    } else if (satisfiesRequirement(ob.requirement, rawValue)) {
      outcome = 'aligned'
    } else if (
      ob.wasAmended &&
      ob.amendedFromRequirement &&
      satisfiesRequirement(ob.amendedFromRequirement, rawValue)
    ) {
      outcome = 'outdated'
    } else {
      outcome = 'weaker'
    }

    results.push({
      obligationId: ob.id,
      clauseRef: ob.clauseRef,
      title: ob.title,
      topic: ob.topic,
      policyKey: ob.policyKey,
      applies: true,
      outcome,
      requiredText: formatRequirementLabel(ob.requirement),
      policyText: formatPolicyValueLabel(ob.requirement, rawValue),
      policyQuote: section?.text ?? 'No matching policy section found.',
      sectionTitle: section?.title ?? 'Unmapped section',
      whyItMatters: ob.whyItMatters,
      ownerFunction: ob.ownerFunction,
      effectiveDate: ob.effectiveDate,
      graceDays: ob.graceDays,
      wasAmended: ob.wasAmended,
      rawPolicyValue: rawValue,
    })
  }

  return results
}

export function buildComplianceTasks(
  comparisons: readonly PolicyComparisonResult[],
  asOfDate: string = DEMO_AS_OF,
  policy: CompliancePolicyConfig = compliancePolicy,
): ComplianceTask[] {
  const tasks: ComplianceTask[] = []

  for (const cmp of comparisons) {
    if (cmp.outcome === 'aligned') continue

    const dueDate = addDaysIso(cmp.effectiveDate, cmp.graceDays)
    const daysRemaining = diffDaysIso(asOfDate, dueDate)

    let status: TaskStatus
    if (daysRemaining < 0) {
      status = 'Overdue'
    } else if (daysRemaining <= policy.dueSoonDays) {
      status = 'Due soon'
    } else {
      status = 'Upcoming'
    }

    let priority: TaskPriority
    if (status === 'Overdue') {
      priority = 'High'
    } else if (status === 'Due soon' || cmp.outcome === 'missing' || cmp.outcome === 'outdated') {
      priority = 'Medium'
    } else {
      priority = 'Low'
    }

    const actionVerb =
      cmp.outcome === 'outdated'
        ? 'Update policy post-amendment:'
        : cmp.outcome === 'missing'
          ? 'Add missing clause:'
          : 'Tighten policy control:'

    tasks.push({
      id: `task-${cmp.obligationId}`,
      obligationId: cmp.obligationId,
      clauseRef: cmp.clauseRef,
      title: `${actionVerb} ${cmp.title}`,
      owner: cmp.ownerFunction,
      dueDate,
      daysRemaining,
      status,
      priority,
      outcome: cmp.outcome,
    })
  }

  return tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export function suggestComplianceAction(
  applicability: readonly ObligationApplicability[],
  comparisons: readonly PolicyComparisonResult[],
  tasks: readonly ComplianceTask[],
): ComplianceSuggestion {
  const applicableCount = applicability.filter((a) => a.applies).length
  if (applicableCount === 0 || tasks.length === 0) {
    return {
      label: 'Suggested next action',
      text: 'No action required for this layer',
      hasAction: false,
    }
  }

  const gapItems = comparisons.filter((c) => c.outcome !== 'aligned')
  const sectionTitles = gapItems.map((c) => c.sectionTitle).join(', ')
  const owners = Array.from(new Set<OwnerFunction>(tasks.map((t) => t.owner))).join(', ')
  const nearestDeadline = tasks[0].dueDate

  return {
    label: 'Suggested next action',
    text: `Update policy sections (${sectionTitles}) and assign tasks to ${owners}; nearest deadline ${nearestDeadline}`,
    hasAction: true,
  }
}

export function buildComplianceConceptSummary(params: {
  layer: NbfcLayer
  circularTitle: string
  applicability: readonly ObligationApplicability[]
  comparisons: readonly PolicyComparisonResult[]
  tasks: readonly ComplianceTask[]
  hasAmendment: boolean
  diffs: readonly AmendmentDiffEntry[]
}): string {
  const applicableCount = params.applicability.filter((a) => a.applies).length
  const alignedCount = params.comparisons.filter((c) => c.outcome === 'aligned').length
  const gapCount = params.comparisons.filter((c) => c.outcome !== 'aligned').length

  const amendmentLine =
    params.hasAmendment && params.diffs.length > 0
      ? `Amendment active: ${params.diffs.length} obligation change(s) applied.`
      : ''

  if (applicableCount === 0) {
    return `${params.circularTitle} (${params.layer} layer): 0 of ${params.applicability.length} obligations apply. No compliance gaps or remediation tasks required.`
  }

  const deadlineLine =
    params.tasks.length > 0
      ? `Nearest deadline: ${params.tasks[0].dueDate} (${params.tasks[0].status}).`
      : 'All applicable obligations match internal policy thresholds.'

  return [
    `${params.circularTitle} (${params.layer} layer): ${applicableCount} of ${params.applicability.length} obligations apply.`,
    amendmentLine,
    `${alignedCount} aligned, ${gapCount} gap(s) identified (${params.tasks.length} task(s) created).`,
    deadlineLine,
  ]
    .filter(Boolean)
    .join(' ')
}

export async function fetchAndVerifyComplianceRecord(
  pack: Pack,
): Promise<ComplianceExtractionRecord> {
  if (!pack.extractionRecord) {
    throw new Error(`Compliance pack "${pack.id}" is missing extractionRecord reference.`)
  }
  const response = await fetch(pack.extractionRecord.path)
  if (!response.ok) {
    throw new Error(`Failed to fetch extraction record for "${pack.id}" (${response.status}).`)
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actualHash = await computeSha256(bytes)
  if (
    actualHash !== null &&
    actualHash.toLowerCase() !== pack.extractionRecord.sha256.toLowerCase()
  ) {
    throw new Error(`Extraction record SHA-256 mismatch for pack "${pack.id}".`)
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as ComplianceExtractionRecord
}
