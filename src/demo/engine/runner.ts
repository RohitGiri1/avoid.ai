import type {
  AuditEntry,
  EngineStatus,
  ScenarioDef,
  StepDef,
  StepExecutionStatus,
} from '@/demo/types'

export interface ScenarioSnapshot<I, S> {
  status: EngineStatus
  input: I | null
  state: S | null
  currentStepIndex: number
  stepStatuses: readonly StepExecutionStatus[]
  log: readonly AuditEntry[]
  speed: 1 | 2
  errorStepId: string | null
  errorMessage: string | null
}

export interface ScenarioRunnerOptions<I, S> {
  reducedMotion?: boolean
  speed?: 1 | 2
  onChange?: (snapshot: ScenarioSnapshot<I, S>) => void
}

export interface ScenarioRunner<I, S> {
  getSnapshot(): ScenarioSnapshot<I, S>
  setInput(input: I | null, options?: { unrecognised?: boolean }): void
  setReducedMotion(reduced: boolean): void
  start(): Promise<void>
  pause(): void
  resume(): void
  restart(): void
  setSpeed(speed: 1 | 2): void
  skipToResult(): Promise<void>
  rerunLive(overrides: Partial<I> | ((prev: I) => I)): Promise<void>
  appendLog(entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }): void
  destroy(): void
}

function cloneState<S>(value: S): S {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value)
    } catch {
      return { ...value }
    }
  }
  return { ...value }
}

export function formatRelativeTime(atMs: number): string {
  return `T+${(Math.max(0, atMs) / 1000).toFixed(1)}s`
}

export function createScenarioRunner<I, S>(
  def: ScenarioDef<I, S>,
  options: ScenarioRunnerOptions<I, S> = {},
): ScenarioRunner<I, S> {
  let reducedMotion = Boolean(options.speed ? options.reducedMotion : options.reducedMotion)
  let speed: 1 | 2 = options.speed ?? 1
  let status: EngineStatus = 'idle'
  let input: I | null = null
  let state: S | null = null
  let currentStepIndex = -1
  let stepStatuses: StepExecutionStatus[] = def.steps.map(() => 'waiting')
  let log: AuditEntry[] = []
  let errorStepId: string | null = null
  let errorMessage: string | null = null

  // Cached boundary right before first "live" step so rerunLive reuses "recorded" outputs
  let preLiveState: S | null = null
  let preLiveLog: AuditEntry[] = []
  let preLiveElapsedMs = 0

  // Execution & timer control
  let abortController: AbortController | null = null
  let activeTimer: ReturnType<typeof setTimeout> | null = null
  let resolveWait: (() => void) | null = null
  let remainingBaseMs = 0
  let waitStartedAt = 0
  let skipping = false
  let elapsedMs = 0
  let activeSegmentStart = 0
  let runPromise: Promise<void> | null = null

  const emit = () => {
    options.onChange?.(getSnapshot())
  }

  const getSnapshot = (): ScenarioSnapshot<I, S> => ({
    status,
    input,
    state,
    currentStepIndex,
    stepStatuses: [...stepStatuses],
    log: [...log],
    speed,
    errorStepId,
    errorMessage,
  })

  const clearWaitTimer = () => {
    if (activeTimer !== null) {
      clearTimeout(activeTimer)
      activeTimer = null
    }
  }

  const cancelExecution = () => {
    clearWaitTimer()
    if (abortController) {
      abortController.abort()
      abortController = null
    }
    if (resolveWait) {
      const fn = resolveWait
      resolveWait = null
      fn()
    }
    skipping = false
    runPromise = null
  }

  const scheduleDelay = (signal: AbortSignal) => {
    clearWaitTimer()
    if (signal.aborted || skipping || reducedMotion || remainingBaseMs <= 0) {
      remainingBaseMs = 0
      const fn = resolveWait
      resolveWait = null
      fn?.()
      return
    }

    const scaledMs = Math.max(1, Math.round(remainingBaseMs / speed))
    waitStartedAt = Date.now()
    activeTimer = setTimeout(() => {
      activeTimer = null
      remainingBaseMs = 0
      const fn = resolveWait
      resolveWait = null
      fn?.()
    }, scaledMs)
  }

  const waitStepDuration = (durationMs: number, signal: AbortSignal): Promise<void> => {
    if (signal.aborted || skipping || reducedMotion || durationMs <= 0) {
      return Promise.resolve()
    }

    return new Promise((resolve) => {
      remainingBaseMs = durationMs
      resolveWait = resolve
      if (status !== 'paused') {
        scheduleDelay(signal)
      }
    })
  }

  const waitIfPaused = (signal: AbortSignal): Promise<void> => {
    if (signal.aborted || skipping || status !== 'paused') {
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      remainingBaseMs = 0
      resolveWait = resolve
    })
  }

  const runFromIndex = async (startIndex: number, baseElapsedMs: number): Promise<void> => {
    if (input === null || state === null) return

    cancelExecution()
    const controller = new AbortController()
    abortController = controller
    const { signal } = controller

    status = 'running'
    errorStepId = null
    errorMessage = null
    elapsedMs = baseElapsedMs
    activeSegmentStart = Date.now()
    emit()

    const firstLiveIdx = def.steps.findIndex((s) => s.kind === 'live')

    const runLoop = async () => {
      try {
        for (let i = startIndex; i < def.steps.length; i += 1) {
          if (signal.aborted) return
          await waitIfPaused(signal)
          if (signal.aborted) return

          if (i === firstLiveIdx && state !== null) {
            preLiveState = cloneState(state)
            preLiveLog = [...log]
            preLiveElapsedMs = elapsedMs + (Date.now() - activeSegmentStart)
          }

          const step: StepDef<I, S> = def.steps[i]
          currentStepIndex = i
          stepStatuses[i] = 'active'
          emit()

          await waitStepDuration(step.durationMs, signal)
          if (signal.aborted) return
          await waitIfPaused(signal)
          if (signal.aborted) return

          const patch = await step.run(state as S, input as I)
          if (signal.aborted) return

          state = { ...(state as S), ...patch }
          const currentAtMs = reducedMotion ? 0 : elapsedMs + (Date.now() - activeSegmentStart)

          const rawEntries = step.log(state)
          const stamped = rawEntries.map((entry) => ({
            ...entry,
            atMs: entry.atMs > 0 ? entry.atMs : currentAtMs,
          }))
          log = [...log, ...stamped]
          stepStatuses[i] = 'done'
          emit()
        }

        if (!signal.aborted) {
          status = 'complete'
          skipping = false
          emit()
        }
      } catch (err) {
        if (signal.aborted) return
        const failedStep = def.steps[currentStepIndex]
        const message = err instanceof Error ? err.message : 'Step execution failed.'
        if (currentStepIndex >= 0 && currentStepIndex < stepStatuses.length) {
          stepStatuses[currentStepIndex] = 'error'
        }
        status = 'error'
        errorStepId = failedStep?.id ?? null
        errorMessage = message
        const currentAtMs = reducedMotion ? 0 : elapsedMs + (Date.now() - activeSegmentStart)
        log = [
          ...log,
          {
            atMs: currentAtMs,
            stepId: failedStep?.id ?? 'unknown',
            actor: failedStep?.actor ?? 'code',
            message: `Error: ${message}`,
          },
        ]
        emit()
      } finally {
        if (abortController === controller) {
          abortController = null
        }
      }
    }

    runPromise = runLoop()
    await runPromise
  }

  const setInput = (nextInput: I | null, opts?: { unrecognised?: boolean }) => {
    cancelExecution()
    input = nextInput
    currentStepIndex = -1
    stepStatuses = def.steps.map(() => 'waiting')
    log = []
    errorStepId = null
    errorMessage = null
    preLiveState = null
    preLiveLog = []
    preLiveElapsedMs = 0
    elapsedMs = 0

    if (nextInput === null) {
      state = null
      status = opts?.unrecognised ? 'unrecognised' : 'idle'
    } else {
      state = def.initialState(nextInput)
      status = 'ready'
    }
    emit()
  }

  const setReducedMotion = (reduced: boolean) => {
    reducedMotion = reduced
  }

  const start = async () => {
    if (input === null) return
    state = def.initialState(input)
    currentStepIndex = -1
    stepStatuses = def.steps.map(() => 'waiting')
    log = []
    errorStepId = null
    errorMessage = null
    preLiveState = null
    preLiveLog = []
    preLiveElapsedMs = 0

    if (def.steps.length === 0) {
      status = 'complete'
      emit()
      return
    }

    await runFromIndex(0, 0)
  }

  const pause = () => {
    if (status !== 'running') return
    status = 'paused'
    elapsedMs += Date.now() - activeSegmentStart

    if (activeTimer !== null) {
      const elapsedInStep = Date.now() - waitStartedAt
      remainingBaseMs = Math.max(0, remainingBaseMs - elapsedInStep * speed)
      clearWaitTimer()
    }
    emit()
  }

  const resume = () => {
    if (status !== 'paused' || !abortController) return
    status = 'running'
    activeSegmentStart = Date.now()
    emit()
    if (resolveWait) {
      scheduleDelay(abortController.signal)
    }
  }

  const restart = () => {
    cancelExecution()
    currentStepIndex = -1
    stepStatuses = def.steps.map(() => 'waiting')
    log = []
    errorStepId = null
    errorMessage = null
    preLiveState = null
    preLiveLog = []
    preLiveElapsedMs = 0
    elapsedMs = 0

    if (input === null) {
      state = null
      status = 'idle'
    } else {
      state = def.initialState(input)
      status = 'ready'
    }
    emit()
  }

  const setSpeed = (nextSpeed: 1 | 2) => {
    if (speed === nextSpeed) return
    if (status === 'running' && activeTimer !== null && abortController) {
      const elapsedInStep = Date.now() - waitStartedAt
      remainingBaseMs = Math.max(0, remainingBaseMs - elapsedInStep * speed)
      speed = nextSpeed
      scheduleDelay(abortController.signal)
    } else {
      speed = nextSpeed
    }
    emit()
  }

  const skipToResult = async () => {
    if (input === null) return
    if (status === 'ready' || status === 'idle') {
      skipping = true
      await start()
      return
    }
    if (status === 'running' || status === 'paused') {
      skipping = true
      if (status === 'paused') {
        status = 'running'
        activeSegmentStart = Date.now()
      }
      clearWaitTimer()
      remainingBaseMs = 0
      if (resolveWait) {
        const fn = resolveWait
        resolveWait = null
        fn()
      }
      if (runPromise) {
        await runPromise
      }
    }
  }

  const rerunLive = async (overrides: Partial<I> | ((prev: I) => I)) => {
    if (input === null) return
    const nextInput =
      typeof overrides === 'function' ? overrides(input) : { ...input, ...overrides }
    input = nextInput

    const firstLiveIdx = def.steps.findIndex((s) => s.kind === 'live')
    if (firstLiveIdx < 0) {
      await start()
      return
    }

    if (preLiveState === null) {
      await start()
      return
    }

    cancelExecution()
    state = cloneState(preLiveState)
    log = [...preLiveLog]
    currentStepIndex = firstLiveIdx - 1
    stepStatuses = def.steps.map((_, idx) => (idx < firstLiveIdx ? 'done' : 'waiting'))
    errorStepId = null
    errorMessage = null

    await runFromIndex(firstLiveIdx, preLiveElapsedMs)
  }

  const appendLog = (entry: Omit<AuditEntry, 'atMs'> & { atMs?: number }) => {
    const computedAt =
      entry.atMs !== undefined
        ? entry.atMs
        : reducedMotion
          ? 0
          : elapsedMs + (activeSegmentStart > 0 ? Date.now() - activeSegmentStart : 0)
    log = [
      ...log,
      {
        ...entry,
        atMs: computedAt,
      },
    ]
    emit()
  }

  const destroy = () => {
    cancelExecution()
  }

  return {
    getSnapshot,
    setInput,
    setReducedMotion,
    start,
    pause,
    resume,
    restart,
    setSpeed,
    skipToResult,
    rerunLive,
    appendLog,
    destroy,
  }
}
