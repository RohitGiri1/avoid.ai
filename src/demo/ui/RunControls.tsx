import type { EngineStatus } from '@/demo/types'

export interface RunControlsProps {
  status: EngineStatus
  canRun: boolean
  speed: 1 | 2
  onRun: () => void
  onPause: () => void
  onResume: () => void
  onRestart: () => void
  onSpeedChange: (speed: 1 | 2) => void
  onSkipToResult: () => void
}

export function RunControls({
  status,
  canRun,
  speed,
  onRun,
  onPause,
  onResume,
  onRestart,
  onSpeedChange,
  onSkipToResult,
}: RunControlsProps) {
  const isRunning = status === 'running'
  const isPaused = status === 'paused'
  const isActive = isRunning || isPaused
  const canStart = canRun && (status === 'ready' || status === 'complete' || status === 'error')
  const canRestart = isActive || status === 'complete' || status === 'error'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={!canStart}
        onClick={onRun}
        className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink bg-stage-ink px-4 py-1.5 text-[0.6875rem] text-stage hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Run
      </button>

      {isRunning ? (
        <button
          type="button"
          onClick={onPause}
          className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink/35 px-3.5 py-1.5 text-[0.6875rem] text-stage-ink hover:border-stage-ink"
        >
          Pause
        </button>
      ) : null}

      {isPaused ? (
        <button
          type="button"
          onClick={onResume}
          className="mono-label min-h-9 cursor-pointer rounded-full border border-caution px-3.5 py-1.5 text-[0.6875rem] text-stage-ink hover:bg-caution/15"
        >
          Resume
        </button>
      ) : null}

      <button
        type="button"
        disabled={!canRestart}
        onClick={onRestart}
        className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink/30 px-3.5 py-1.5 text-[0.6875rem] text-stage-ink hover:border-stage-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        Restart
      </button>

      <div
        role="group"
        aria-label="Simulation speed"
        className="inline-flex rounded-full border border-stage-ink/25 p-0.5"
      >
        {([1, 2] as const).map((factor) => (
          <button
            key={factor}
            type="button"
            aria-pressed={speed === factor}
            onClick={() => onSpeedChange(factor)}
            className={`mono-label min-h-8 cursor-pointer rounded-full px-2.5 py-0.5 text-[0.6875rem] transition-colors ${
              speed === factor
                ? 'bg-stage-ink text-stage'
                : 'text-stage-ink/75 hover:text-stage-ink'
            }`}
          >
            {factor}×
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={!canStart && !isActive}
        onClick={onSkipToResult}
        className="mono-label min-h-9 cursor-pointer rounded-full border border-stage-ink/30 px-3.5 py-1.5 text-[0.6875rem] text-stage-ink hover:border-stage-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        Skip to result
      </button>
    </div>
  )
}
