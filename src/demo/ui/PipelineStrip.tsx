import { demoCopy } from '@/data/demo'
import type { StepDef, StepExecutionStatus } from '@/demo/types'

export interface PipelineStripProps<I, S> {
  steps: readonly StepDef<I, S>[]
  stepStatuses: readonly StepExecutionStatus[]
  showActors: boolean
}

function getStepTagBadgeClasses(kind: StepDef<unknown, unknown>['kind']): string {
  if (kind === 'live') {
    return 'border-verified/60 text-stage-ink'
  }
  if (kind === 'ai-concept') {
    return 'border-caution/70 text-stage-ink'
  }
  return 'border-stage-ink/25 text-stage-ink/85'
}

function getStatusMarker(status: StepExecutionStatus): { icon: string; label: string } {
  if (status === 'done') return { icon: '✓', label: 'Done' }
  if (status === 'active') return { icon: '●', label: 'Running' }
  if (status === 'error') return { icon: '!', label: 'Error' }
  return { icon: '○', label: 'Waiting' }
}

export function PipelineStrip<I, S>({ steps, stepStatuses, showActors }: PipelineStripProps<I, S>) {
  if (steps.length === 0) {
    return (
      <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4 font-mono text-xs text-stage-ink/75">
        Pipeline strip ready. Steps for this scenario appear when a pack is active.
      </div>
    )
  }

  const completedCount = stepStatuses.filter((s) => s === 'done').length
  const progressRatio =
    steps.length > 1 ? Math.min(1, completedCount / (steps.length - 1)) : completedCount
  const singleRowDesktop = steps.length <= 6

  return (
    <div className="rounded-2xl border border-stage-ink/15 bg-[#121620] p-4">
      {!singleRowDesktop ? (
        <div
          aria-hidden="true"
          className="mb-4 hidden h-0.5 w-full overflow-hidden rounded-full bg-stage-ink/15 min-[900px]:block"
        >
          <div
            style={{
              transform: `scaleX(${progressRatio})`,
              transformOrigin: 'left center',
            }}
            className="h-full w-full bg-stage-ink transition-transform duration-200"
          />
        </div>
      ) : null}

      <div className="relative">
        {/* Desktop horizontal progress connector (single-row pipelines <= 6 steps) */}
        {singleRowDesktop ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-6 left-6 hidden h-0.5 bg-stage-ink/15 min-[900px]:block"
          >
            <div
              style={{
                transform: `scaleX(${progressRatio})`,
                transformOrigin: 'left center',
              }}
              className="h-full w-full bg-stage-ink transition-transform duration-200"
            />
          </div>
        ) : null}

        {/* Mobile vertical progress connector */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 bottom-4 left-3.5 w-0.5 bg-stage-ink/15 min-[900px]:hidden"
        >
          <div
            style={{
              transform: `scaleY(${progressRatio})`,
              transformOrigin: 'top center',
            }}
            className="h-full w-full bg-stage-ink transition-transform duration-200"
          />
        </div>

        <ol
          className={`relative grid grid-cols-1 gap-4 min-[900px]:gap-3 ${
            singleRowDesktop
              ? 'min-[900px]:grid-flow-col min-[900px]:auto-cols-fr'
              : 'min-[900px]:grid-cols-2 min-[1180px]:grid-cols-5'
          }`}
        >
          {steps.map((step, index) => {
            const state = stepStatuses[index] ?? 'waiting'
            const marker = getStatusMarker(state)

            return (
              <li
                key={step.id}
                data-step-id={step.id}
                data-step-status={state}
                className="relative flex items-start gap-3 pl-8 min-[900px]:flex-col min-[900px]:pl-0"
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs min-[900px]:relative min-[900px]:left-auto min-[900px]:top-auto ${
                    state === 'done'
                      ? 'border-verified bg-stage text-verified'
                      : state === 'active'
                        ? 'border-stage-ink bg-stage-ink text-stage'
                        : state === 'error'
                          ? 'border-risk bg-stage text-risk'
                          : 'border-stage-ink/30 bg-stage text-stage-ink/70'
                  }`}
                >
                  {marker.icon}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-stage-ink">
                    {step.label}
                    <span className="sr-only"> ({marker.label})</span>
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`mono-label rounded-full border px-2 py-0.5 text-[0.625rem] ${getStepTagBadgeClasses(
                        step.kind,
                      )}`}
                    >
                      {demoCopy.stepTagLabels[step.kind]}
                    </span>

                    {showActors && step.actor !== 'none' ? (
                      <span className="mono-label rounded-full border border-stage-ink/25 bg-stage px-2 py-0.5 text-[0.625rem] text-stage-ink/85">
                        {step.actor}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
