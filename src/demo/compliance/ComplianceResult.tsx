import { memo, useCallback, useEffect, useId, useMemo, useState } from 'react'
import { complianceCopy, compliancePolicy, DEMO_AS_OF, type NbfcLayer } from '@/data/demo'
import type { AuditEntry, EngineStatus, StepExecutionStatus } from '@/demo/types'
import { diffDaysIso } from '@/demo/compliance/checks'
import type {
  ComplianceInput,
  ComplianceState,
  ComplianceTask,
  ObligationApplicability,
  OwnerFunction,
  ParsedPolicySection,
  PolicyComparisonResult,
  PolicyFieldSpec,
} from '@/demo/compliance/types'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export interface ComplianceResultProps {
  status: EngineStatus
  state: ComplianceState | null
  input: ComplianceInput | null
  stepStatuses: readonly StepExecutionStatus[]
  rerunLive: (
    overrides: Partial<ComplianceInput> | ((prev: ComplianceInput) => ComplianceInput),
  ) => Promise<void>
  appendLog: (entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }) => void
}

const LAYERS: readonly NbfcLayer[] = ['Base', 'Middle', 'Upper']

function formatValForAudit(v: number | boolean | null | undefined): string {
  if (v === null || v === undefined) return 'Not specified'
  if (typeof v === 'boolean') return v ? 'Present (true)' : 'Disabled (false)'
  return String(v)
}

function OutcomeBadge({ outcome }: { outcome: PolicyComparisonResult['outcome'] }) {
  const cfg = {
    aligned: {
      cls: 'border-verified text-verified',
      icon: '✓',
      label: 'Aligned',
    },
    weaker: {
      cls: 'border-caution text-caution',
      icon: '▲',
      label: 'Weaker than required',
    },
    missing: {
      cls: 'border-risk text-risk',
      icon: '!',
      label: 'Missing',
    },
    outdated: {
      cls: 'border-risk text-risk',
      icon: '!',
      label: 'Outdated after amendment',
    },
  }[outcome]

  return (
    <span
      className={`mono-label inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.625rem] ${cfg.cls}`}
    >
      <span aria-hidden="true">{cfg.icon}</span>
      <span>{cfg.label}</span>
    </span>
  )
}

function TaskStatusBadge({ taskStatus }: { taskStatus: ComplianceTask['status'] }) {
  const cfg = {
    Overdue: { cls: 'border-risk text-risk', icon: '!' },
    'Due soon': { cls: 'border-caution text-caution', icon: '▲' },
    Upcoming: { cls: 'border-stage-ink/40 text-stage-ink/85', icon: '○' },
  }[taskStatus]

  return (
    <span
      className={`mono-label inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.625rem] ${cfg.cls}`}
    >
      <span aria-hidden="true">{cfg.icon}</span>
      <span>{taskStatus}</span>
    </span>
  )
}

function ComplianceSummaryCard({
  fullSummary,
  status,
  prefersReducedMotion,
}: {
  fullSummary: string
  status: EngineStatus
  prefersReducedMotion: boolean
}) {
  const [typedProgress, setTypedProgress] = useState(0)
  const needsTyping = Boolean(fullSummary) && !prefersReducedMotion && status !== 'complete'

  useEffect(() => {
    if (!needsTyping) return
    let pos = 0
    const timer = window.setInterval(() => {
      pos += 18
      if (pos >= fullSummary.length) {
        setTypedProgress(fullSummary.length)
        window.clearInterval(timer)
      } else {
        setTypedProgress(pos)
      }
    }, 35)
    return () => window.clearInterval(timer)
  }, [fullSummary.length, needsTyping])

  const text = needsTyping ? fullSummary.slice(0, typedProgress) : fullSummary

  return (
    <section
      aria-label="Compliance concept summary"
      className="rounded-2xl border border-caution/40 bg-[#121620] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="mono-label text-xs text-stage-ink">Compliance summary</h3>
        <span className="mono-label rounded-full border border-caution/70 px-2 py-0.5 text-[0.625rem] text-caution">
          AI (concept)
        </span>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-stage-ink/90">{text}</p>
      <p className="mt-3 border-t border-stage-ink/15 pt-2 font-mono text-[0.6875rem] text-caution">
        Concept: in the product a model drafts this from verified facts. Here a template does.
      </p>
    </section>
  )
}

const ObligationsTable = memo(function ObligationsTable({
  rows,
}: {
  rows: readonly ObligationApplicability[]
}) {
  return (
    <section
      aria-label="Regulatory obligations applicability"
      className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="mono-label text-xs text-stage-ink">Circular obligations ({rows.length})</h3>
        <span className="mono-label rounded-full border border-stage-ink/25 px-2.5 py-0.5 text-[0.625rem] text-stage-ink/85">
          {complianceCopy.extractionNote}
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Obligations applicability table"
        className="mt-3 max-h-72 overflow-auto rounded-xl border border-stage-ink/15 bg-stage focus-visible:outline-2 focus-visible:outline-stage-ink"
      >
        <table className="w-full min-w-[620px] border-collapse text-left font-mono text-xs">
          <thead className="sticky top-0 z-10 bg-[#161b26] text-[0.6875rem] text-stage-ink/80">
            <tr>
              <th className="px-3 py-2">Clause</th>
              <th className="px-3 py-2">Obligation</th>
              <th className="px-3 py-2">Applies</th>
              <th className="px-3 py-2">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stage-ink/10">
            {rows.map((row) => (
              <tr
                key={row.obligationId}
                className={row.applies ? undefined : 'text-stage-ink/60 opacity-85'}
              >
                <td className="whitespace-nowrap px-3 py-2.5 text-stage-ink/80">{row.clauseRef}</td>
                <td className="px-3 py-2.5 text-stage-ink">{row.title}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  {row.applies ? (
                    <span className="inline-flex items-center gap-1 text-verified">
                      <span aria-hidden="true">✓</span>
                      <span>Applies</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-stage-ink/75">
                      <span aria-hidden="true">—</span>
                      <span>Does not apply</span>
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-stage-ink/80">{row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
})

function DeadlineTimeline({
  tasks,
  demoAsOf,
}: {
  tasks: readonly ComplianceTask[]
  demoAsOf: string
}) {
  if (tasks.length === 0) return null

  const minDay = Math.min(-20, ...tasks.map((t) => t.daysRemaining)) - 5
  const maxDay = Math.max(35, ...tasks.map((t) => t.daysRemaining)) + 5
  const span = Math.max(1, maxDay - minDay)
  const pctFor = (days: number) => Math.max(14, Math.min(86, 14 + ((days - minDay) / span) * 72))

  const todayX = pctFor(0)
  const dueSoonEndX = pctFor(compliancePolicy.dueSoonDays)

  return (
    <div className="mt-4 rounded-xl border border-stage-ink/15 bg-stage p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] font-mono text-stage-ink/80">
        <span>Deadline timeline relative to {demoAsOf}</span>
        <span>
          Left of {demoAsOf}: Overdue · +0..+{compliancePolicy.dueSoonDays}d: Due soon
          (illustrative)
        </span>
      </div>

      <svg
        viewBox="0 0 600 76"
        role="img"
        aria-label={`Timeline of ${tasks.length} compliance deadlines relative to demo date ${demoAsOf}`}
        className="mt-2 h-20 w-full overflow-visible"
      >
        {/* Base horizontal track */}
        <line x1="20" y1="42" x2="580" y2="42" stroke="rgba(242,241,236,0.28)" strokeWidth="2" />
        {/* Due soon highlight band */}
        <rect
          x={todayX * 5.6 + 20}
          y="36"
          width={Math.max(4, (dueSoonEndX - todayX) * 5.6)}
          height="12"
          fill="rgba(245,165,36,0.22)"
          rx="3"
        />
        {/* Demo date vertical marker */}
        <line
          x1={todayX * 5.6 + 20}
          y1="14"
          x2={todayX * 5.6 + 20}
          y2="60"
          stroke="#f2f1ec"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <text
          x={todayX * 5.6 + 20}
          y="10"
          textAnchor="middle"
          fill="#f2f1ec"
          fontSize="9"
          fontFamily="monospace"
        >
          Demo date ({demoAsOf})
        </text>

        {/* Task deadline pins */}
        {tasks.map((task, idx) => {
          const cx = pctFor(task.daysRemaining) * 5.6 + 20
          const color =
            task.status === 'Overdue'
              ? '#ff4b3a'
              : task.status === 'Due soon'
                ? '#f5a524'
                : '#18a957'
          const yOffset = idx % 2 === 0 ? 58 : 70
          return (
            <g key={task.id}>
              <circle cx={cx} cy="42" r="5" fill={color} stroke="#0b0d12" strokeWidth="1.5" />
              <text
                x={cx}
                y={yOffset}
                textAnchor="middle"
                fill="#f2f1ec"
                fontSize="8.5"
                fontFamily="monospace"
              >
                {task.owner} ({task.dueDate})
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function PolicyFieldEditor({
  section,
  field,
  currentValue,
  onCommit,
}: {
  section: ParsedPolicySection
  field: PolicyFieldSpec
  currentValue: number | boolean | null | undefined
  onCommit: (sectionTitle: string, fieldKey: string, nextValue: number | boolean | null) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  if (field.valueType === 'boolean') {
    const mode =
      currentValue === null || currentValue === undefined ? 'null' : currentValue ? 'true' : 'false'
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stage-ink/15 bg-stage p-2.5">
        <span className="text-xs text-stage-ink/90">{field.label}</span>
        <div role="group" aria-label={field.label} className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { id: 'true', label: 'Present', val: true },
              { id: 'false', label: 'Disabled', val: false },
              { id: 'null', label: 'Not specified', val: null },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={mode === opt.id}
              onClick={() => {
                if (mode !== opt.id) {
                  onCommit(section.title, field.key, opt.val)
                }
              }}
              className={`mono-label min-h-9 cursor-pointer rounded-full border px-3 py-1 text-[0.625rem] ${
                mode === opt.id
                  ? 'border-stage-ink bg-stage-ink text-stage'
                  : 'border-stage-ink/30 text-stage-ink hover:border-stage-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const numericDisplay =
    draft !== null ? draft : typeof currentValue === 'number' ? String(currentValue) : ''
  const isNotSpecified = currentValue === null || currentValue === undefined

  const commitNumber = () => {
    const raw = numericDisplay.trim()
    if (!raw) {
      if (!isNotSpecified) {
        onCommit(section.title, field.key, null)
      }
      setDraft(null)
      setError(null)
      return
    }
    const num = Number(raw)
    const min = field.min ?? 0
    const max = field.max ?? 1000
    if (!Number.isFinite(num) || num < min || num > max) {
      setError(`Enter ${min}–${max}`)
      return
    }
    const rounded = Math.round(num)
    setError(null)
    setDraft(null)
    if (rounded !== currentValue) {
      onCommit(section.title, field.key, rounded)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stage-ink/15 bg-stage p-2.5">
      <label htmlFor={inputId} className="text-xs text-stage-ink/90">
        {field.label}
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={field.min ?? 0}
          max={field.max ?? 1000}
          placeholder="Not specified"
          value={numericDisplay}
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
          }}
          onBlur={commitNumber}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitNumber()
            }
          }}
          className={`min-h-9 w-28 rounded-lg border bg-[#121620] px-2.5 py-1 font-mono text-xs text-stage-ink placeholder:text-stage-ink/45 ${
            error ? 'border-risk' : 'border-stage-ink/35'
          }`}
        />

        <button
          type="button"
          aria-pressed={isNotSpecified}
          onClick={() => {
            setDraft(null)
            setError(null)
            if (!isNotSpecified) {
              onCommit(section.title, field.key, null)
            }
          }}
          className={`mono-label min-h-9 cursor-pointer rounded-full border px-3 py-1 text-[0.625rem] ${
            isNotSpecified
              ? 'border-caution bg-caution/15 text-caution'
              : 'border-stage-ink/30 text-stage-ink hover:border-stage-ink'
          }`}
        >
          Not specified
        </button>

        {error ? <span className="font-mono text-[0.625rem] text-risk">{error}</span> : null}
      </div>
    </div>
  )
}

export function ComplianceResult({
  status,
  state,
  input,
  stepStatuses,
  rerunLive,
  appendLog,
}: ComplianceResultProps) {
  const prefersReducedMotion = useReducedMotion()
  const [editMode, setEditMode] = useState(false)
  const [signOffRecord, setSignOffRecord] = useState<{
    packId: string
    choice: 'Accept plan' | 'Request changes' | null
    note: string
  } | null>(null)
  const [streamCount, setStreamCount] = useState(1)

  const editSwitchId = useId()
  const signOffNoteId = useId()

  const activePackId = state?.packId ?? ''
  const effectiveSignOffChoice =
    signOffRecord?.packId === activePackId ? signOffRecord.choice : null
  const effectiveSignOffNote = signOffRecord?.packId === activePackId ? signOffRecord.note : ''

  // Stream obligations cleanly after Step 2 (Circular read); reveal all on complete or reducedMotion
  const circularReadDone = stepStatuses[1] === 'done'
  const totalObligations = state?.applicability.length ?? 0
  const needsStreaming =
    circularReadDone &&
    totalObligations > 0 &&
    !prefersReducedMotion &&
    status !== 'complete' &&
    stepStatuses[2] !== 'done'

  useEffect(() => {
    if (!needsStreaming) return
    let c = 1
    const timer = window.setInterval(() => {
      c += 1
      if (c >= totalObligations) {
        setStreamCount(totalObligations)
        window.clearInterval(timer)
      } else {
        setStreamCount(c)
      }
    }, 110)
    return () => window.clearInterval(timer)
  }, [needsStreaming, totalObligations])

  const visibleApplicability = useMemo(() => {
    if (!state) return []
    if (!circularReadDone) return []
    if (needsStreaming) return state.applicability.slice(0, streamCount)
    return state.applicability
  }, [circularReadDone, needsStreaming, state, streamCount])

  const handleLayerChange = useCallback(
    (nextLayer: NbfcLayer) => {
      if (!input || input.layer === nextLayer) return
      const msg = `NBFC layer switched: ${input.layer} -> ${nextLayer}`
      void rerunLive((prev) => ({
        ...prev,
        layer: nextLayer,
        pendingAuditMessages: [...prev.pendingAuditMessages, msg],
      }))
    },
    [input, rerunLive],
  )

  const handlePolicyFieldEdit = useCallback(
    (sectionTitle: string, fieldKey: string, nextValue: number | boolean | null) => {
      if (!state || !input) return
      const section = state.extractionRecord?.policySections.find((s) =>
        s.fields?.some((f) => f.key === fieldKey),
      )
      const oldValue = Object.prototype.hasOwnProperty.call(input.policyValueOverrides, fieldKey)
        ? input.policyValueOverrides[fieldKey]
        : section?.values[fieldKey]

      const msg = `Edited by visitor: ${sectionTitle}: ${formatValForAudit(oldValue)} -> ${formatValForAudit(nextValue)}`
      void rerunLive((prev) => ({
        ...prev,
        policyValueOverrides: {
          ...prev.policyValueOverrides,
          [fieldKey]: nextValue,
        },
        pendingAuditMessages: [...prev.pendingAuditMessages, msg],
        editHistory: [...prev.editHistory, msg],
      }))
    },
    [input, rerunLive, state],
  )

  const handleResetEdits = () => {
    const msg = 'Edited by visitor: Reset to original fictional policy values'
    void rerunLive((prev) => ({
      ...prev,
      policyValueOverrides: {},
      pendingAuditMessages: [msg],
      editHistory: [],
    }))
  }

  const tasksByOwner = useMemo(() => {
    const grouped = new Map<OwnerFunction, ComplianceTask[]>()
    for (const task of state?.tasks ?? []) {
      const list = grouped.get(task.owner) ?? []
      list.push(task)
      grouped.set(task.owner, list)
    }
    return Array.from(grouped.entries())
  }, [state?.tasks])

  if (!state || status === 'idle' || !input) {
    return (
      <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stage-ink/80">
          <span>
            <strong className="text-stage-ink">{complianceCopy.demoDateLabel}:</strong> {DEMO_AS_OF}
          </span>
          <span className="mono-label rounded-full border border-caution/60 px-2.5 py-0.5 text-[0.625rem] text-caution">
            {complianceCopy.dueSoonBadge}
          </span>
        </div>
      </div>
    )
  }

  const isEdited = state.editCount > 0
  const record = state.extractionRecord

  return (
    <div className="space-y-4">
      {/* Header + Layer Control + Edit Mode Toggle */}
      <div className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono-label rounded-full border border-caution/60 px-2.5 py-0.5 text-[0.625rem] text-caution">
                Concept preview · Phase 2
              </span>
              <span className="mono-label rounded-full border border-stage-ink/30 px-2.5 py-0.5 text-[0.625rem] text-stage-ink/85">
                {complianceCopy.demoDateLabel}: {state.demoAsOf}
              </span>
              <span className="mono-label rounded-full border border-caution/60 px-2.5 py-0.5 text-[0.625rem] text-caution">
                {complianceCopy.dueSoonBadge}
              </span>
            </div>

            <h2 className="mt-2 text-lg font-semibold text-stage-ink">{state.packTitle}</h2>
            <p className="mt-0.5 font-mono text-[0.6875rem] text-stage-ink/80">
              Circular: {state.circularName}
              {state.amendmentName ? ` + Amendment: ${state.amendmentName}` : ''} · Policy:{' '}
              {state.policyName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEdited ? (
              <>
                <span className="mono-label rounded-full border border-caution bg-caution/15 px-3 py-1 text-[0.625rem] text-caution">
                  Edited by you (demo)
                </span>
                <button
                  type="button"
                  onClick={handleResetEdits}
                  className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink/35 px-3 py-1 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
                >
                  Reset to original
                </button>
              </>
            ) : null}

            <button
              type="button"
              role="switch"
              aria-checked={editMode}
              aria-labelledby={editSwitchId}
              onClick={() => setEditMode((prev) => !prev)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-stage-ink/30 bg-stage px-3 py-1 hover:border-stage-ink"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 items-center rounded-full border ${
                  editMode ? 'border-caution bg-caution' : 'border-stage-ink/40'
                }`}
              >
                <span
                  className={`block h-2.5 w-2.5 rounded-full transition-transform ${
                    editMode ? 'translate-x-3.5 bg-stage' : 'translate-x-0.5 bg-stage-ink'
                  }`}
                />
              </span>
              <span id={editSwitchId} className="mono-label text-[0.6875rem] text-stage-ink">
                Edit policy values
              </span>
            </button>
          </div>
        </div>

        {/* Always-available NBFC Layer Segmented Control */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stage-ink/15 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="mono-label text-xs text-stage-ink">NBFC layer:</span>
            <div
              role="group"
              aria-label="NBFC layer selector"
              className="inline-flex rounded-full border border-stage-ink/25 bg-stage p-0.5"
            >
              {LAYERS.map((layer) => {
                const active = input.layer === layer
                return (
                  <button
                    key={layer}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleLayerChange(layer)}
                    className={`mono-label min-h-9 cursor-pointer rounded-full px-3.5 py-1 text-[0.6875rem] transition-colors ${
                      active ? 'bg-stage-ink text-stage' : 'text-stage-ink/80 hover:text-stage-ink'
                    }`}
                  >
                    {layer}
                  </button>
                )
              })}
            </div>
            <span className="mono-label rounded-full border border-caution/50 px-2 py-0.5 text-[0.625rem] text-caution">
              {complianceCopy.layerHelpLabel}
            </span>
          </div>

          <span className="mono-label rounded-full border border-stage-ink/25 px-2.5 py-0.5 text-[0.625rem] text-stage-ink">
            Active layer: {state.layer}
          </span>
        </div>

        {/* Policy Values Editor Panel (when Edit Mode ON) */}
        {editMode && record ? (
          <div className="mt-4 space-y-3 border-t border-stage-ink/15 pt-4">
            <h3 className="mono-label text-xs text-stage-ink">Editable fictional policy fields</h3>
            {record.policySections.map((section) => (
              <div
                key={section.id}
                className="rounded-xl border border-stage-ink/15 bg-[#121620] p-3"
              >
                <p className="text-xs font-medium text-stage-ink">{section.title}</p>
                <div className="mt-2 space-y-2">
                  {(section.fields ?? []).map((field) => {
                    const currentVal = Object.prototype.hasOwnProperty.call(
                      input.policyValueOverrides,
                      field.key,
                    )
                      ? input.policyValueOverrides[field.key]
                      : section.values[field.key]

                    return (
                      <PolicyFieldEditor
                        key={field.key}
                        section={section}
                        field={field}
                        currentValue={currentVal}
                        onCommit={handlePolicyFieldEdit}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Amendment Changes Panel (Pack D when amendment attached) */}
      {state.hasAmendment && state.diffs.length > 0 ? (
        <section
          aria-label="Amendment changes detected"
          className="rounded-2xl border border-caution/60 bg-[#121620] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="mono-label text-xs text-stage-ink">Changes detected from amendment</h3>
            <span className="mono-label rounded-full border border-caution px-2.5 py-0.5 text-[0.625rem] text-caution">
              {record?.amendment?.circularRef ?? 'Amendment'}
            </span>
          </div>

          <ul className="mt-3 space-y-2 text-xs">
            {state.diffs.map((d) => (
              <li
                key={d.obligationId}
                className="rounded-xl border border-stage-ink/15 bg-stage p-3 font-mono"
              >
                <p className="font-semibold text-stage-ink">
                  {d.clauseRef} — {d.title}
                </p>
                {d.requirementDiff ? (
                  <p className="mt-1 text-caution">Requirement: {d.requirementDiff}</p>
                ) : null}
                {d.effectiveDateDiff ? (
                  <p className="mt-0.5 text-stage-ink/85">Effective date: {d.effectiveDateDiff}</p>
                ) : null}
                {d.graceDaysDiff ? (
                  <p className="mt-0.5 text-stage-ink/75">Grace window: {d.graceDaysDiff}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Obligations Table */}
      {visibleApplicability.length > 0 ? <ObligationsTable rows={visibleApplicability} /> : null}

      {/* Gap Cards: Required vs Our Policy */}
      {state.comparisons.length > 0 ? (
        <section
          aria-label="Policy mapping comparisons"
          className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
        >
          <h3 className="mono-label text-xs text-stage-ink">
            Policy mapping &amp; gap analysis ({state.comparisons.length} applicable)
          </h3>

          <div className="mt-3 space-y-3">
            {state.comparisons.map((cmp) => (
              <article
                key={cmp.obligationId}
                className="rounded-2xl border border-stage-ink/15 bg-stage p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="mono-label text-[0.625rem] text-stage-ink/70">{cmp.clauseRef}</p>
                    <h4 className="text-sm font-semibold text-stage-ink">{cmp.title}</h4>
                  </div>
                  <OutcomeBadge outcome={cmp.outcome} />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-stage-ink/15 bg-[#121620] p-3 text-xs">
                    <p className="mono-label text-[0.625rem] text-stage-ink/70">Required</p>
                    <p className="mt-1 font-mono font-medium text-stage-ink">{cmp.requiredText}</p>
                    <p className="mt-1 font-mono text-[0.6875rem] text-stage-ink/75">
                      Effective {cmp.effectiveDate} · Grace {cmp.graceDays}d · Owner{' '}
                      {cmp.ownerFunction}
                    </p>
                  </div>

                  <div className="rounded-xl border border-stage-ink/15 bg-[#121620] p-3 text-xs">
                    <p className="mono-label text-[0.625rem] text-stage-ink/70">
                      Our policy ({cmp.sectionTitle})
                    </p>
                    <p className="mt-1 font-mono font-medium text-stage-ink">{cmp.policyText}</p>
                    <p className="mt-1 text-stage-ink/80">&ldquo;{cmp.policyQuote}&rdquo;</p>
                  </div>
                </div>

                <p className="mt-2.5 text-xs text-stage-ink/75">
                  <strong className="text-stage-ink">Why it matters:</strong> {cmp.whyItMatters}
                </p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* Tasks by Owner + Accessible Deadline Timeline */}
      {stepStatuses[6] === 'done' ? (
        <section
          aria-label="Compliance remediation tasks"
          className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="mono-label text-xs text-stage-ink">
              Remediation tasks ({state.tasks.length})
            </h3>
            <span className="mono-label text-[0.625rem] text-stage-ink/75">
              Computed against demo date {state.demoAsOf}
            </span>
          </div>

          {state.tasks.length === 0 ? (
            <p className="mt-3 rounded-xl border border-verified/50 bg-verified/10 p-3 text-xs text-stage-ink">
              ✓ No remediation tasks generated for {state.layer} layer.
            </p>
          ) : (
            <>
              <div className="mt-3 space-y-3">
                {tasksByOwner.map(([owner, list]) => (
                  <div
                    key={owner}
                    className="rounded-xl border border-stage-ink/15 bg-stage p-3 text-xs"
                  >
                    <h4 className="mono-label text-[0.6875rem] text-stage-ink">Owner: {owner}</h4>
                    <ul className="mt-2 space-y-2">
                      {list.map((task) => (
                        <li
                          key={task.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-t border-stage-ink/10 pt-2 first:border-t-0 first:pt-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-stage-ink">{task.title}</p>
                            <p className="font-mono text-[0.6875rem] text-stage-ink/75">
                              {task.clauseRef} · Due {task.dueDate} (
                              {diffDaysIso(state.demoAsOf, task.dueDate) >= 0
                                ? `in ${task.daysRemaining}d`
                                : `${Math.abs(task.daysRemaining)}d overdue`}
                              ) · Priority: {task.priority}
                            </p>
                          </div>
                          <TaskStatusBadge taskStatus={task.status} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <DeadlineTimeline tasks={state.tasks} demoAsOf={state.demoAsOf} />
            </>
          )}
        </section>
      ) : null}

      {/* Summary & Suggested Next Action Cards */}
      {state.conceptSummary || state.suggestion ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {state.conceptSummary ? (
            <ComplianceSummaryCard
              fullSummary={state.conceptSummary}
              status={status}
              prefersReducedMotion={prefersReducedMotion}
            />
          ) : null}

          {state.suggestion ? (
            <section
              aria-label="Suggested next action"
              className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="mono-label text-xs text-stage-ink">{state.suggestion.label}</h3>
                <span
                  className={`mono-label rounded-full border px-2.5 py-0.5 text-[0.625rem] ${
                    state.suggestion.hasAction
                      ? 'border-caution text-caution'
                      : 'border-verified text-verified'
                  }`}
                >
                  {state.suggestion.hasAction ? '▲ Action needed' : '✓ Clear'}
                </span>
              </div>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-stage-ink">
                {state.suggestion.text}
              </p>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Compliance Head Sign-off Panel */}
      {status === 'complete' ? (
        <section
          aria-label="Compliance head sign-off panel"
          className="rounded-2xl border border-stage-ink/20 bg-[#121620] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="mono-label text-xs text-stage-ink">
              Compliance head sign-off (demo only)
            </h3>
            <span className="mono-label rounded-full border border-stage-ink/30 px-2.5 py-0.5 text-[0.625rem] text-stage-ink/85">
              Human
            </span>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor={signOffNoteId}
                className="mono-label block text-[0.625rem] text-stage-ink/75"
              >
                Optional sign-off note (kept in memory only)
              </label>
              <input
                id={signOffNoteId}
                type="text"
                value={effectiveSignOffNote}
                onChange={(e) =>
                  setSignOffRecord({
                    packId: activePackId,
                    choice: effectiveSignOffChoice,
                    note: e.target.value,
                  })
                }
                placeholder="Notes for remediation plan..."
                className="mt-1 min-h-9 w-full rounded-xl border border-stage-ink/25 bg-stage px-3 py-1.5 text-xs text-stage-ink placeholder:text-stage-ink/50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['Accept plan', 'Request changes'] as const).map((choice) => {
                const selected = effectiveSignOffChoice === choice
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSignOffRecord({
                        packId: activePackId,
                        choice,
                        note: effectiveSignOffNote,
                      })
                      const suffix = effectiveSignOffNote.trim()
                        ? ` — Note: ${effectiveSignOffNote.trim()}`
                        : ''
                      appendLog({
                        stepId: 'compliance-sign-off',
                        actor: 'human',
                        message: `Decision recorded (demo only): ${choice}${suffix}`,
                      })
                    }}
                    className={`mono-label min-h-9 cursor-pointer rounded-full border px-4 py-1.5 text-[0.6875rem] transition-colors ${
                      selected
                        ? 'border-stage-ink bg-stage-ink text-stage'
                        : 'border-stage-ink/35 bg-stage text-stage-ink hover:border-stage-ink'
                    }`}
                  >
                    {choice}
                  </button>
                )
              })}

              {effectiveSignOffChoice ? (
                <span className="font-mono text-xs text-verified">
                  ✓ Recorded: {effectiveSignOffChoice} (demo only)
                </span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
