import { complianceCopy, compliancePolicy, DEMO_AS_OF } from '@/data/demo'
import { shortHash } from '@/demo/recognition'
import type { AuditEntry, Pack, RecognizedFile, ScenarioDef } from '@/demo/types'
import {
  buildComplianceConceptSummary,
  buildComplianceTasks,
  checkObligationsApplicability,
  comparePolicyObligations,
  fetchAndVerifyComplianceRecord,
  resolveEffectiveObligations,
  suggestComplianceAction,
} from '@/demo/compliance/checks'
import type {
  ComplianceExtractionRecord,
  ComplianceInput,
  ComplianceState,
} from '@/demo/compliance/types'

export function acceptComplianceFiles(
  recognized: readonly RecognizedFile[],
): ComplianceInput | null {
  if (recognized.length === 0) return null

  const packIds = new Set(recognized.map((item) => item.pack.id))
  if (packIds.size > 1) return null

  const hasOriginalCircular = recognized.some(
    (item) => item.entry.kind === 'circular' && item.entry.role !== 'amendment',
  )
  const hasPolicy = recognized.some((item) => item.entry.kind === 'policy')
  if (!hasOriginalCircular || !hasPolicy) return null

  const hasAmendmentFile = recognized.some(
    (item) => item.entry.kind === 'circular' && item.entry.role === 'amendment',
  )

  return {
    packId: recognized[0].pack.id,
    recognized,
    hasAmendmentFile,
    layer: compliancePolicy.defaultLayer,
    policyValueOverrides: {},
    pendingAuditMessages: [],
    editHistory: [],
  }
}

export function explainComplianceRejection(recognized: readonly RecognizedFile[]): string | null {
  if (recognized.length === 0) return null

  const packIds = new Set(recognized.map((item) => item.pack.id))
  if (packIds.size > 1) {
    return 'These files belong to different sample packs. Please select circular and policy files from a single pack.'
  }

  const hasOriginalCircular = recognized.some(
    (item) => item.entry.kind === 'circular' && item.entry.role !== 'amendment',
  )
  if (!hasOriginalCircular) {
    return 'Missing required document: Original regulatory circular (kind: circular). Upload the circular alongside the internal policy to check applicability and gaps.'
  }

  const hasPolicy = recognized.some((item) => item.entry.kind === 'policy')
  if (!hasPolicy) {
    return 'Missing required document: Internal NBFC policy (kind: policy). Compliance mapping requires a policy document to compare against circular obligations.'
  }

  return null
}

export interface ComplianceScenarioOptions {
  loadRecord?: (pack: Pack) => Promise<ComplianceExtractionRecord>
}

interface InternalComplianceState extends ComplianceState {
  policyAlreadyLogged: boolean
  pendingAuditMessages: readonly string[]
}

export function createComplianceScenario(
  options: ComplianceScenarioOptions = {},
): ScenarioDef<ComplianceInput, InternalComplianceState> {
  const loadRecord = options.loadRecord ?? fetchAndVerifyComplianceRecord

  return {
    id: 'compliance',
    title: 'Avoid Comply',
    banner: complianceCopy.banner,
    bannerNote: complianceCopy.fictionalNote,
    accepts: acceptComplianceFiles,
    explainRejection: explainComplianceRejection,
    initialState: (input) => {
      const pack = input.recognized[0]?.pack
      const origCircular = input.recognized.find(
        (r) => r.entry.kind === 'circular' && r.entry.role !== 'amendment',
      )
      const amendCircular = input.recognized.find(
        (r) => r.entry.kind === 'circular' && r.entry.role === 'amendment',
      )
      const policyDoc = input.recognized.find((r) => r.entry.kind === 'policy')

      return {
        packId: input.packId,
        packTitle: pack?.title ?? input.packId,
        circularName: origCircular?.entry.name ?? 'Circular PDF',
        policyName: policyDoc?.entry.name ?? 'Policy PDF',
        amendmentName: amendCircular?.entry.name,
        hasAmendment: input.hasAmendmentFile,
        layer: input.layer,
        demoAsOf: DEMO_AS_OF,
        fileLabels: input.recognized.map(
          (item) =>
            `${item.entry.name} (${item.entry.kind}${item.entry.role ? `, ${item.entry.role}` : ''}, ${shortHash(item.sha256)})`,
        ),
        extractionRecord: null,
        effectiveObligations: [],
        applicability: [],
        comparisons: [],
        diffs: [],
        tasks: [],
        conceptSummary: '',
        suggestion: null,
        signOff: null,
        editCount: input.editHistory.length,
        editHistory: input.editHistory,
        policyAlreadyLogged: false,
        pendingAuditMessages: [],
      }
    },
    steps: [
      {
        id: 'documents-received',
        label: 'Documents received',
        kind: 'recorded',
        actor: 'none',
        durationMs: 280,
        run: () => ({}),
        log: (state) => [
          {
            atMs: 0,
            stepId: 'documents-received',
            actor: 'none',
            tag: 'recorded',
            message: `Received ${state.fileLabels.length} verified document(s): ${state.fileLabels.join(' · ')}`,
          },
        ],
      },
      {
        id: 'circular-read',
        label: 'Circular read',
        kind: 'recorded',
        actor: 'code',
        durationMs: 600,
        run: async (_state, input) => {
          const pack = input.recognized[0]?.pack
          if (!pack) throw new Error('No compliance sample pack active.')
          const record = await loadRecord(pack)
          const { effectiveObligations } = resolveEffectiveObligations(
            record,
            input.hasAmendmentFile,
          )
          return {
            extractionRecord: record,
            effectiveObligations,
          }
        },
        log: (state) => [
          {
            atMs: 0,
            stepId: 'circular-read',
            actor: 'code',
            tag: 'recorded',
            message: `Loaded ${state.effectiveObligations.length} obligation(s) from "${state.extractionRecord?.circularRef ?? state.packId}". ${complianceCopy.extractionNote}`,
          },
        ],
      },
      {
        id: 'applicability-checked',
        label: 'Applicability checked',
        kind: 'live',
        actor: 'code',
        durationMs: 420,
        run: (state, input) => {
          const record = state.extractionRecord
          if (!record) throw new Error('Circular extraction record unavailable.')
          const { effectiveObligations, diffs } = resolveEffectiveObligations(
            record,
            input.hasAmendmentFile,
          )
          const applicability = checkObligationsApplicability(
            effectiveObligations,
            input.layer,
            DEMO_AS_OF,
          )
          return {
            layer: input.layer,
            hasAmendment: input.hasAmendmentFile,
            effectiveObligations,
            diffs,
            applicability,
            editCount: input.editHistory.length,
            editHistory: input.editHistory,
            pendingAuditMessages: input.pendingAuditMessages,
          }
        },
        log: (state) => {
          const entries: AuditEntry[] = []
          for (const msg of state.pendingAuditMessages) {
            entries.push({
              atMs: 0,
              stepId: 'visitor-action',
              actor: 'human',
              message: msg,
            })
          }
          const appliedCount = state.applicability.filter((a) => a.applies).length
          entries.push({
            atMs: 0,
            stepId: 'applicability-checked',
            actor: 'code',
            tag: 'live',
            message: `Layer ${state.layer} on ${state.demoAsOf}: ${appliedCount} of ${state.applicability.length} obligation(s) apply.`,
          })
          return entries
        },
      },
      {
        id: 'policy-read',
        label: 'Policy read',
        kind: 'recorded',
        actor: 'code',
        durationMs: 360,
        run: (state) => {
          if (state.policyAlreadyLogged) {
            return {}
          }
          return {
            policyAlreadyLogged: true,
          }
        },
        log: (state) => [
          {
            atMs: 0,
            stepId: 'policy-read',
            actor: 'code',
            tag: 'recorded',
            message: `Loaded ${state.extractionRecord?.policySections.length ?? 0} section(s) from "${state.extractionRecord?.policyTitle ?? state.policyName}"${state.pendingAuditMessages.length > 0 ? ' (cached from initial read)' : ''}.`,
          },
        ],
      },
      {
        id: 'policy-mapped',
        label: 'Policy mapped & compared',
        kind: 'live',
        actor: 'code',
        durationMs: 460,
        run: (state, input) => {
          const record = state.extractionRecord
          if (!record) throw new Error('Policy extraction record unavailable.')
          const comparisons = comparePolicyObligations(
            state.applicability,
            record.policySections,
            input.policyValueOverrides,
          )
          return { comparisons }
        },
        log: (state) => {
          const counts = state.comparisons.reduce(
            (acc, item) => {
              acc[item.outcome] += 1
              return acc
            },
            { aligned: 0, weaker: 0, missing: 0, outdated: 0 },
          )
          return [
            {
              atMs: 0,
              stepId: 'policy-mapped',
              actor: 'code',
              tag: 'live',
              message: `Mapped ${state.comparisons.length} applicable obligation(s): ${counts.aligned} aligned, ${counts.weaker} weaker, ${counts.missing} missing, ${counts.outdated} outdated.`,
            },
          ]
        },
      },
      {
        id: 'changes-detected',
        label: 'Changes detected',
        kind: 'live',
        actor: 'code',
        durationMs: 320,
        run: () => ({}),
        log: (state) => [
          {
            atMs: 0,
            stepId: 'changes-detected',
            actor: 'code',
            tag: 'live',
            message: state.hasAmendment
              ? `Detected ${state.diffs.length} amendment change(s) (${state.diffs.map((d) => `${d.clauseRef}: ${d.requirementDiff ?? ''}`).join('; ')}).`
              : 'No amendment document attached; evaluated original circular rules only.',
          },
        ],
      },
      {
        id: 'tasks-created',
        label: 'Tasks created',
        kind: 'live',
        actor: 'code',
        durationMs: 380,
        run: (state) => {
          const tasks = buildComplianceTasks(state.comparisons, DEMO_AS_OF)
          return { tasks }
        },
        log: (state) => [
          {
            atMs: 0,
            stepId: 'tasks-created',
            actor: 'code',
            tag: 'live',
            message:
              state.tasks.length === 0
                ? 'Created 0 remediation tasks.'
                : `Created ${state.tasks.length} task(s): ${state.tasks.map((t) => `${t.owner} due ${t.dueDate} (${t.status})`).join(' · ')}`,
          },
        ],
      },
      {
        id: 'summary-drafted',
        label: 'Summary drafted',
        kind: 'ai-concept',
        actor: 'ai',
        durationMs: 560,
        run: (state) => {
          const conceptSummary = buildComplianceConceptSummary({
            layer: state.layer,
            circularTitle: state.extractionRecord?.circularTitle ?? state.circularName,
            applicability: state.applicability,
            comparisons: state.comparisons,
            tasks: state.tasks,
            hasAmendment: state.hasAmendment,
            diffs: state.diffs,
          })
          return { conceptSummary }
        },
        log: () => [
          {
            atMs: 0,
            stepId: 'summary-drafted',
            actor: 'ai',
            tag: 'ai-concept',
            message:
              'Drafted templated summary from mapped figures. Concept: in the product a model drafts this from verified facts. Here a template does.',
          },
        ],
      },
      {
        id: 'next-action-suggested',
        label: 'Next action suggested',
        kind: 'live',
        actor: 'code',
        durationMs: 320,
        run: (state) => ({
          suggestion: suggestComplianceAction(state.applicability, state.comparisons, state.tasks),
        }),
        log: (state) => [
          {
            atMs: 0,
            stepId: 'next-action-suggested',
            actor: 'code',
            tag: 'live',
            message: `Suggested next action: ${state.suggestion?.text ?? 'No action required for this layer'}`,
          },
        ],
      },
      {
        id: 'compliance-sign-off',
        label: 'Compliance head sign-off',
        kind: 'human',
        actor: 'human',
        durationMs: 220,
        run: () => ({}),
        log: () => [
          {
            atMs: 0,
            stepId: 'compliance-sign-off',
            actor: 'human',
            message:
              'Ready for Compliance head sign-off below (Accept plan / Request changes — demo only).',
          },
        ],
      },
    ],
  }
}

export const complianceScenario = createComplianceScenario()
